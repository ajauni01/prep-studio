declare module 'pdf-parse' {
  const pdf: (bytes:Uint8Array)=>Promise<{text:string;numpages:number}>;
  export default pdf;
}
