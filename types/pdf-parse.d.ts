declare module 'pdf-parse' {
  const pdf: (buffer:Buffer)=>Promise<{text:string;numpages:number}>;
  export default pdf;
}
