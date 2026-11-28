'use client';
import {useEffect} from 'react';
import {SandpackProvider,SandpackLayout,SandpackCodeEditor,SandpackPreview,SandpackConsole,useSandpack} from '@codesandbox/sandpack-react';
import {REACT_CSS} from '@/lib/react-challenges';
function Persist({onChange}:{onChange:(code:string)=>void}){
 const {sandpack}=useSandpack();
 const code=sandpack.files['/App.tsx']?.code||'';
 useEffect(()=>{if(code)onChange(code);},[code,onChange]);
 return null;
}
export default function ReactPlayground({id,code,onChange}:{id:string;code:string;onChange:(code:string)=>void}){
 return <div className="react-sandpack">
  <SandpackProvider key={id} template="react-ts" theme="dark" files={{'/App.tsx':{code,active:true},'/styles.css':{code:REACT_CSS},'/index.tsx':{code:'import React from "react";import {createRoot} from "react-dom/client";import App from "./App";createRoot(document.getElementById("root")!).render(<App/>);',hidden:true},'/public/index.html':{code:'<div id="root"></div>',hidden:true}}} options={{activeFile:'/App.tsx',visibleFiles:['/App.tsx','/styles.css'],recompileMode:'delayed',recompileDelay:500}}>
   <Persist onChange={onChange}/>
   <SandpackLayout><SandpackCodeEditor showLineNumbers showTabs closableTabs={false} style={{minHeight:400}}/><SandpackPreview showOpenInCodeSandbox={false} showRefreshButton style={{minHeight:400}}/></SandpackLayout>
   <SandpackConsole style={{minHeight:100,maxHeight:180}}/>
  </SandpackProvider>
 </div>;
}
