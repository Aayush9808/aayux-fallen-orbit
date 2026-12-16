import './ui/base.css'
import './ui/title.css'
import './ui/hud.css'
import './ui/panels.css'
import { App } from './app'

const app=new App()
if(import.meta.env.DEV) Object.assign(window,{aayux:app})
app.start()
