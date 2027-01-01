import tailwind from '@tailwindcss/vite'
import {defineConfig,loadEnv} from 'vite'
export default defineConfig(({mode})=>({
  plugins:[tailwind()], esbuild:{jsx:'automatic'},
  server:{host:'127.0.0.1',fs:{allow:['.','../shared','../node_modules']},strictPort:true,proxy:{'/api':'http://127.0.0.1:'+(loadEnv(mode, process.cwd(),'PORT').PORT||5000)}}
}))

