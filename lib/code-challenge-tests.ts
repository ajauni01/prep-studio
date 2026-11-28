import 'server-only';
export const HIDDEN_TESTS:Record<string,{input:string;output:string}[]>={
 'js-payment':[{input:'3\n-10 10 -2',output:'-2'},{input:'1\n9999',output:'9999'}],
 'ts-errors':[{input:'4\nERROR ERROR ERROR ERROR',output:'4'},{input:'0',output:'0'}],
 'py-logs':[{input:'["CRITICAL","critical","CRITICAL"]',output:'2'},{input:'["INFO"]',output:'0'}],
 'cs-stock':[{input:'5 0',output:'REJECTED'},{input:'4 4',output:'APPROVED'}],
 'cs-di':[{input:'UNKNOWN',output:'EMAIL: Unknown event'},{input:'PAID',output:'EMAIL: Receipt sent'}],
 'java-latency':[{input:'3\n0 0 0',output:'0'},{input:'1\n9999',output:'9999'}],
 'cpp-unique':[{input:'4\n-1 -1 5 5',output:'2'},{input:'3\n1 2 3',output:'3'}],
 'cs-linq':[{input:'0',output:'0 0'},{input:'4\n100 100 99 -1',output:'2 200'}],
 'cs-validation':[{input:'TX-a 10000',output:'VALID'},{input:'TX- 200',output:'INVALID'},{input:'TX-8 0',output:'INVALID'}],
 'py-two-sum':[{input:'2 6\n3 3',output:'YES'},{input:'1 6\n3',output:'NO'},{input:'0 0',output:'NO'}],
 'js-brackets':[{input:'',output:'VALID'},{input:'(((',output:'INVALID'},{input:'{}[]()',output:'VALID'}],
 'cs-binary-search':[{input:'0 5',output:'-1'},{input:'5 1\n1 1 1 1 1',output:'0'}]
};
