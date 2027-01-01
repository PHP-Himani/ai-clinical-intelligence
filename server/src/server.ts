import 'dotenv/config'
import { createApp } from './app.ts'
import { getAppConfig } from './config/app.config.ts'

const { port, host } = getAppConfig()
createApp().listen(port, host, () => console.info('Clinical API listening on loopback'))
