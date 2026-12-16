import AppKit
import WebKit
import UniformTypeIdentifiers

// The macOS app hosts the full offline game. All browser navigation is restricted
// to the embedded document. No HTTP server, third-party runtime or login.
@main
@MainActor
final class Pilot: NSObject, NSApplicationDelegate, NSWindowDelegate,
                   WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    let testing = CommandLine.arguments.contains("--smoke-test")
    let keys = ["aayux.fallen-orbit.save.1", "aayux.fallen-orbit.previous.1", "aayux.fallen-orbit.prefs.1"]
    let title = "AAYUX: Fallen Orbit"
    var window: NSWindow!
    var engine: WKWebView!
    var game: URL!
    var saves: URL!
    var capture = false
    var closing = false
    var monitor: Any?
    var deltaX: CGFloat = 0
    var deltaY: CGFloat = 0
    var pendingMotion = false
    var testFolder: URL?

    static func main() {
        let app = NSApplication.shared
        let delegate = Pilot()
        app.delegate = delegate
        app.setActivationPolicy(delegate.testing ? .accessory : .regular)
        withExtendedLifetime(delegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ note: Notification) {
        let fs = FileManager.default
        guard let url = Bundle.main.url(forResource: "Game", withExtension: "html") else {
            fail("Game.html is missing from the application bundle.")
            return
        }
        game = url
        do {
            if testing {
                let t = fs.temporaryDirectory.appendingPathComponent("aayux-check-" + UUID().uuidString, isDirectory: true)
                saves = t
                testFolder = t
            } else {
                let base = try fs.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
                saves = base.appendingPathComponent("AAYUX/Fallen Orbit", isDirectory: true)
            }
            try fs.createDirectory(at: saves, withIntermediateDirectories: true)
        } catch {
            fail("Save directory unavailable. " + error.localizedDescription)
            return
        }

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.isElementFullscreenEnabled = false
        let user = config.userContentController
        user.add(self, name: "aayuxShell")
        var data = [String: String]()
        for key in keys {
            let path = saves.appendingPathComponent(key + ".json")
            if let value = try? String(contentsOf: path, encoding: .utf8) { data[key] = value }
        }
        let json = (try? JSONSerialization.data(withJSONObject: data)) ?? Data("{}".utf8)
        let prelude = "window.aayuxFiles = " + String(decoding: json, as: UTF8.self) + ";"
        user.addUserScript(WKUserScript(source: prelude, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if testing {
            let source = """
            const report = (status, text) => window.webkit.messageHandlers.aayuxShell.postMessage({op:"report",status,text});
            window.addEventListener("error", e => report("error", e.message + " " + e.lineno));
            window.addEventListener("unhandledrejection", e => report("error",String(e.reason)));
            const oldError=console.error;
            console.error=(...args)=>{report("error",args.map(String).join(" ").slice(0,1600));oldError(...args)};
            window.addEventListener("load", async () => {
              report("stage",document.title);
              const press=(code,type="keydown")=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
              const tap=(code)=>{press(code);press(code,"keyup")};
              function until(selector,fn){
                if(document.querySelector(selector)){fn();return}
                setTimeout(()=>until(selector,fn),80)
              }
              until('[data-do=new]',()=>{
                document.querySelector('[data-do=credits]').click();
                if(!document.body.innerText.includes("Aayush Kumar Shrivastav"))return report('error','Missing creator');
                document.querySelector('[data-do=back]').click();
                document.querySelector('[data-do=new]').click();
              });
              until('#cinematic .skip',()=>{
                report('stage','skipping flyover');
                tap('Space');
                press('KeyW');
                let frames=0, validFrames=0;
                const look=()=>{
                  if(++frames<47)return requestAnimationFrame(look);
                  const scene=document.getElementById('scene');
                  const gl=scene.getContext('webgl2');
                  const pixels=new Uint8Array(16*16*4);
                  gl.readPixels(gl.drawingBufferWidth/2,gl.drawingBufferHeight/2,16,16,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
                  let total=0;
                  for(let i=0;i<pixels.length;i+=4)total+=pixels[i]+pixels[i+1]+pixels[i+2];
                  if(gl.getError())return report('error','WebGL error');
                  // An animation callback can arrive between presentation and
                  // the next draw. Require several populated buffers.
                  if(total>=30)validFrames++;
                  if(validFrames<4&&frames<95)return requestAnimationFrame(look);
                  if(validFrames<4)return report('error','WebGL output missing');
                  report('stage','WebGL '+gl.drawingBufferWidth+'x'+gl.drawingBufferHeight+' verified frames '+validFrames);
                  press('KeyW','keyup');
                  tap('Escape');
                  if(!document.querySelector('[data-do=resume]'))return report('error','Pause failed');
                  const record=JSON.parse(window.aayuxFiles["aayux.fallen-orbit.save.1"]);
                  if(record.pos[2]>679)return report('error','Movement failed');
                  document.querySelector('[data-do=title-save]').click();
                  until('[data-do=continue]',()=>{
                    document.querySelector('[data-do=continue]').click();
                    until('#scene.live',()=>report('ok','movement, save, reload, render and menus passed'));
                  });
                };
                requestAnimationFrame(look);
              })
            });
            """
            user.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
            DispatchQueue.main.asyncAfter(deadline: .now() + 50) { [weak self] in self?.fail("App check timed out") }
        }
        let available = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1440, height: 900)
        let width = testing ? 1056 : min(1680, min(available.width*0.94, (available.height-60)*16/9))
        let frame = NSRect(x: 0, y: 0, width: width, height: width*9/16)
        let style: NSWindow.StyleMask = [.titled, .closable, .miniaturizable, .resizable]
        window = NSWindow(contentRect: frame, styleMask: style, backing: .buffered, defer: false)
        window.title = title
        window.backgroundColor = NSColor(calibratedRed: 0.03, green: 0.08, blue: 0.1, alpha: 1)
        window.isReleasedWhenClosed = false
        window.delegate = self
        window.collectionBehavior.insert(.fullScreenPrimary)
        window.contentMinSize = NSSize(width: 780, height: 490)
        window.acceptsMouseMovedEvents = true
        engine = WKWebView(frame: frame, configuration: config)
        engine.navigationDelegate = self
        engine.uiDelegate = self
        engine.allowsBackForwardNavigationGestures = false
        engine.underPageBackgroundColor = window.backgroundColor
        window.contentView = engine
        window.center()
        if testing {
            window.ignoresMouseEvents = true
            window.alphaValue = 0.01
            window.orderBack(nil)
        } else {
            installMenu()
            window.makeKeyAndOrderFront(nil)
            window.makeFirstResponder(engine)
            NSApp.activate(ignoringOtherApps: true)
            monitor = NSEvent.addLocalMonitorForEvents(matching: [.mouseMoved,.leftMouseDragged,.rightMouseDragged,.otherMouseDragged]) { [weak self] event in
                guard let self, self.capture, self.window.isKeyWindow else { return event }
                self.handleMotion(event)
                return nil
            }
        }
        engine.loadFileURL(game, allowingReadAccessTo: game)
    }

    func installMenu() {
        let bar = NSMenu()
        let appMenu = NSMenu(title: "AAYUX")
        bar.addItem(withTitle: "", action: nil, keyEquivalent: "").submenu = appMenu
        appMenu.addItem(withTitle: "About AAYUX", action: #selector(about), keyEquivalent: "").target = self
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Hide AAYUX", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(withTitle: "Quit AAYUX", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let view = NSMenu(title:"View")
        bar.addItem(withTitle:"View",action:nil,keyEquivalent:"").submenu = view
        let toggle = view.addItem(withTitle:"Toggle Full Screen", action:#selector(NSWindow.toggleFullScreen(_:)),keyEquivalent:"f")
        toggle.keyEquivalentModifierMask = [.command, .control]
        view.addItem(withTitle:"Minimize",action:#selector(NSWindow.miniaturize(_:)),keyEquivalent:"m")
        view.addItem(withTitle:"Close",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        NSApp.mainMenu = bar
    }

    @objc func about() {
        suspendGame()
        NSApp.orderFrontStandardAboutPanel(options: [
            .applicationName:title,
            .credits:NSAttributedString(string:"Created by Aayush Kumar Shrivastav")
        ])
    }

    func handleMotion(_ event: NSEvent) {
        deltaX += event.deltaX
        deltaY += event.deltaY
        guard !pendingMotion else { return }
        pendingMotion = true
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            let x = self.deltaX, y = self.deltaY
            self.deltaX = 0
            self.deltaY = 0
            self.pendingMotion = false
            guard self.capture else { return }
            self.script("window.dispatchEvent(new CustomEvent('aayux-look',{detail:[\(x),\(y)]}));")
        }
    }
    func setCapture(_ enable: Bool) {
        guard !testing, enable != capture else { return }
        if enable {
            guard NSApp.isActive, window.isKeyWindow else { return }
            NSCursor.hide()
            CGAssociateMouseAndMouseCursorPosition(0)
            capture = true
        } else {
            CGAssociateMouseAndMouseCursorPosition(1)
            NSCursor.unhide()
            capture = false
        }
    }
    func suspendGame() {
        setCapture(false)
        if !testing { script("window.dispatchEvent(new Event('aayux-pause'));window.aayuxFlush?.()") }
    }
    func windowDidResignKey(_ notification: Notification) { suspendGame() }
    func applicationWillResignActive(_ notification: Notification) { suspendGame() }
    func windowShouldClose(_ sender:NSWindow) -> Bool {
        NSApp.terminate(nil)
        return false
    }
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        setCapture(false)
        if closing || engine == nil { return .terminateNow }
        closing = true
        let finish = { [weak self] in
            guard let self, self.closing else { return }
            self.closing = false
            sender.reply(toApplicationShouldTerminate: true)
        }
        engine.evaluateJavaScript("window.aayuxFlush?.();true") { _,_ in finish() }
        DispatchQueue.main.asyncAfter(deadline:.now()+1) { finish() }
        return .terminateLater
    }
    func applicationWillTerminate(_ notification: Notification) {
        setCapture(false)
        if let monitor { NSEvent.removeMonitor(monitor) }
    }

    func script(_ command: String) { engine?.evaluateJavaScript(command, completionHandler:nil) }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String:Any],
              let op = body["op"] as? String else { return }
        switch op {
        case "capture": setCapture(body["enabled"] as? Bool == true)
        case "fullscreen": window.toggleFullScreen(nil)
        case "write":
            guard let key = body["key"] as? String, keys.contains(key),
                  let raw = body["value"] as? String, raw.utf8.count <= 1024*1024 else { return }
            do {
                try Data(raw.utf8).write(to:saves.appendingPathComponent(key+".json"), options:.atomic)
            } catch {
                script("window.dispatchEvent(new Event('aayux-storage-error'))")
            }
        case "saveAs":
            guard !testing, let name = body["filename"] as? String, !name.contains("/"),
                  let b64 = body["data"] as? String, b64.count<66000000,
                  let file = Data(base64Encoded:b64) else { return }
            let panel = NSSavePanel()
            panel.nameFieldStringValue = name
            panel.allowedContentTypes = name.hasSuffix(".png") ? [.png] : [.json]
            panel.beginSheetModal(for:window) { [weak self] response in
                if response == .OK, let url=panel.url {
                    do { try file.write(to:url,options:.atomic) }
                    catch { self?.script("window.dispatchEvent(new Event('aayux-storage-error'))") }
                }
            }
        case "report":
            guard testing else { return }
            let status=body["status"] as? String ?? "error", text=body["text"] as? String ?? ""
            if status=="error" { fail(text); return }
            print(text)
            fflush(stdout)
            if status=="ok" {
                let file=saves.appendingPathComponent(keys[0]+".json")
                guard let record=try? Data(contentsOf:file),record.count>160 else {
                    fail("Native save file not written"); return
                }
                if let testFolder { try? FileManager.default.removeItem(at:testFolder) }
                exit(0)
            }
        default: break
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let address = action.request.url
        let allowed = address?.isFileURL == true && address?.standardizedFileURL == game.standardizedFileURL
        decisionHandler(allowed ? .allow : .cancel)
    }
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json]
        panel.allowsMultipleSelection = false
        panel.beginSheetModal(for:window) { response in completionHandler(response == .OK ? panel.urls : nil) }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        setCapture(false)
        fail("The graphics process ended. Reopen AAYUX to resume from the last save.")
    }
    func fail(_ text: String) {
        setCapture(false)
        if testing {
            fputs(text + "\n", stderr)
            if let testFolder { try? FileManager.default.removeItem(at:testFolder) }
            exit(1)
        }
        let alert=NSAlert()
        alert.messageText=title
        alert.informativeText=text
        alert.runModal()
        NSApp.terminate(nil)
    }
}
