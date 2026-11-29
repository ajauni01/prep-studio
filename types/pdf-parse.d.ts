declare module 'pdf-parse' {
  /** Parse document bytes and resolve with extracted text and the number of pages. */
  const pdf: (bytes:Uint8Array)=>Promise<{text:string;numpages:number}>;
  export default pdf;
}
