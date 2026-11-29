export type RunLanguage = 'javascript'|'typescript'|'python'|'csharp'|'java'|'cpp';
export type PracticeTrack = 'problem-solving'|'dotnet'|'dsa';
export const PRACTICE_TRACKS: {id:PracticeTrack;label:string;description:string;example:string}[] = [
 {id:'problem-solving',label:'Problem solving',description:'Practical, everyday programming challenges based on workplace scenarios; no advanced algorithms required.',example:'Process payment records, validate input, debug logs'},
 {id:'dotnet',label:'.NET / C#',description:'Code-focused .NET interview practice: C# fundamentals, LINQ, interfaces, DI and error handling.',example:'Implement an interface, use LINQ, validate data'},
 {id:'dsa',label:'Data structures & algorithms',description:'Classic algorithmic interview problems, with attention to correctness, edge cases and complexity.',example:'Hash maps, arrays, stacks and sets'}
];
/** Check an input against the supported track IDs before using it to select coding exercises. */
export function isPracticeTrack(value:unknown):value is PracticeTrack {return PRACTICE_TRACKS.some(track=>track.id===value);}

export type JudgeChallenge = {id:string;track:PracticeTrack;language:RunLanguage;title:string;scenario:string;goal:string;starter:string;hint:string;samples:{input:string;output:string}[]};
export const LANGUAGES:{id:RunLanguage;label:string;monaco:string}[]=[
 {id:'javascript',label:'JavaScript (Node)',monaco:'javascript'},
 {id:'typescript',label:'TypeScript',monaco:'typescript'},
 {id:'python',label:'Python 3',monaco:'python'},
 {id:'csharp',label:'C#',monaco:'csharp'},
 {id:'java',label:'Java',monaco:'java'},
 {id:'cpp',label:'C++17',monaco:'cpp'}
];
export const JUDGE_CHALLENGES:JudgeChallenge[]=[
 {id:'js-payment',track:'problem-solving',language:'javascript',title:'Reconcile captured payments',scenario:'A checkout service records integer amounts including refunds. Finance needs the accurate sum.',goal:'Read N followed by N integer amounts. Print the total. Handle zero records and negative refunds.',starter:`const fs=require('fs');\nconst tokens=fs.readFileSync(0,'utf8').trim().split(/\\s+/);\nconst n=Number(tokens[0]||0);\n// TODO: sum the next n amounts.\nconsole.log(0);`,hint:'Use .slice(1,n+1).reduce((sum,x)=>sum+Number(x),0).',samples:[{input:'4\n125 -25 80 20',output:'200'},{input:'0',output:'0'}]},
 {id:'ts-errors',track:'problem-solving',language:'typescript',title:'Count failed jobs',scenario:'A TypeScript background worker receives job outcomes and must report operational failures.',goal:'Read N followed by N tokens OK or ERROR. Print the count of ERROR.',starter:`declare function require(name:string):any;\nconst fs=require('fs');\nconst tokens:string[]=fs.readFileSync(0,'utf8').trim().split(/\\s+/);\nconst n=Number(tokens[0]||0);\n// TODO: count ERROR outcomes.\nconsole.log(0);`,hint:'Loop from index 1 through n; increment on ERROR.',samples:[{input:'5\nOK ERROR OK ERROR ERROR',output:'3'},{input:'3\nOK OK OK',output:'0'}]},
 {id:'py-logs',track:'problem-solving',language:'python',title:'Count critical log events',scenario:'An Azure application emits a JSON list of severity strings. The alerting service needs a critical count.',goal:'Read a JSON array of strings from stdin. Count entries equal to CRITICAL, case-sensitive.',starter:`import json,sys\nlevels=json.loads(sys.stdin.read() or '[]')\n# TODO\nprint(0)`,hint:"Use sum(level=='CRITICAL' for level in levels).",samples:[{input:'["INFO","CRITICAL","WARN","CRITICAL"]',output:'2'},{input:'[]',output:'0'}]},
 {id:'cs-stock',track:'problem-solving',language:'csharp',title:'Validate inventory reservations',scenario:'Warehouse staff request stock allocations. Validate requests before saving. Database-level concurrency protection is still required.',goal:'Input stock and requested quantity. Print APPROVED if requested is positive and <= stock, otherwise REJECTED.',starter:`using System;\nclass Program {\n static void Main(){\n  var t=Console.In.ReadToEnd().Split((char[])null,StringSplitOptions.RemoveEmptyEntries);\n  int stock=int.Parse(t[0]),qty=int.Parse(t[1]);\n  // TODO validate stock and qty.\n  Console.WriteLine("REJECTED");\n }\n}`,hint:'qty > 0 && qty <= stock.',samples:[{input:'12 4',output:'APPROVED'},{input:'3 5',output:'REJECTED'}]},
 {id:'cs-di',track:'dotnet',language:'csharp',title:'Dependency injection — notification service',scenario:'A payment processing service must send alerts without depending directly on one delivery provider. In production you would register services with ASP.NET Core DI; in this self-contained compiler exercise you practice the same constructor-injection principle without a web-host dependency.',goal:'Read an event type from stdin: PAID, FAILED, or any other value. Define INotifier, EmailNotifier and CheckoutService. Inject INotifier into the CheckoutService constructor. Output EMAIL: Receipt sent for PAID, EMAIL: Payment failed for FAILED, and EMAIL: Unknown event for other inputs. Do not create EmailNotifier inside CheckoutService.',starter:`using System;
public interface INotifier { string Notify(string message); }
public class EmailNotifier : INotifier {
    public string Notify(string message) { return "EMAIL: " + message; }
}
public class CheckoutService {
    private readonly INotifier _notifier;
    // TODO: Add a constructor that receives INotifier, store it in _notifier.
    public CheckoutService(INotifier notifier) { _notifier = notifier; }
    public string Handle(string eventName) {
        // TODO: Map PAID, FAILED and other values to messages and call _notifier.Notify().
        return _notifier.Notify("Unknown event");
    }
}
public class Program {
    public static void Main() {
        var eventName = (Console.ReadLine() ?? "").Trim();
        var service = new CheckoutService(new EmailNotifier()); // Composition root
        Console.WriteLine(service.Handle(eventName));
    }
}`,hint:'Dependency inversion: CheckoutService depends on INotifier, not EmailNotifier. Let Program create the concrete implementation and inject it. Scoped/Singleton/Transient lifetimes are ASP.NET host concerns and are NOT simulated in this standalone challenge.',samples:[{input:'PAID',output:'EMAIL: Receipt sent'},{input:'FAILED',output:'EMAIL: Payment failed'}]},
 {id:'java-latency',track:'problem-solving',language:'java',title:'Find worst API latency',scenario:'A performance monitor receives response times in milliseconds and flags the slowest sample.',goal:'Read N followed by N nonnegative latencies. Print the maximum, or 0 when N=0.',starter:`import java.util.*;\npublic class Main {\n public static void main(String[] args){\n  Scanner sc=new Scanner(System.in);\n  int n=sc.nextInt();\n  // TODO process n latency samples.\n  System.out.println(0);\n }\n}`,hint:'Use Math.max as you scan each value.',samples:[{input:'4\n38 210 62 91',output:'210'},{input:'0',output:'0'}]},
 {id:'cpp-unique',track:'dsa',language:'cpp',title:'Deduplicate incident IDs',scenario:'A monitoring service receives repeated incident identifiers. Operations wants the distinct count.',goal:'Read N followed by N integer IDs. Print the number of unique IDs.',starter:`#include <bits/stdc++.h>\nusing namespace std;\nint main(){int n;cin>>n;\n// TODO add each ID to a set.\ncout<<0<<"\\n";}`,hint:'Use std::unordered_set<int> and its size().',samples:[{input:'6\n15 17 15 12 17 15',output:'3'},{input:'0',output:'0'}]},
 {id:'cs-linq',track:'dotnet',language:'csharp',title:'Summarize paid invoices using LINQ',scenario:'An internal billing report receives invoice totals and must summarize high-value invoices using LINQ.',goal:'Read N and then N integer invoice amounts. Output the count of invoices greater than or equal to 100, followed by a space and their sum. For no qualifying invoices, print 0 0.',starter:`using System;
using System.Linq;
class Program {
 static void Main() {
  var tokens = Console.In.ReadToEnd().Split((char[])null, StringSplitOptions.RemoveEmptyEntries);
  int n = int.Parse(tokens[0]);
  var amounts = tokens.Skip(1).Take(n).Select(int.Parse);
  // TODO: filter amounts >= 100, count them, and sum them using LINQ.
  Console.WriteLine("0 0");
 }
}`,hint:'Use amounts.Where(x => x >= 100).ToArray(), then Count() and Sum(). Materializing once avoids repeated enumeration.',samples:[{input:'5\n50 120 200 -20 100',output:'3 420'},{input:'3\n10 20 30',output:'0 0'}]},
 {id:'cs-validation',track:'dotnet',language:'csharp',title:'Validate a payment request with C#',scenario:'An API receives transaction identifiers and integer amounts. Validate the input before processing a request.',goal:'Read a request ID and an integer amount separated by whitespace. Print VALID only if the ID begins with TX- (case-sensitive), has at least one character after the dash, and the amount is between 1 and 10000 inclusive. Otherwise print INVALID.',starter:`using System;
class Program {
 static void Main(){
  var tokens=Console.In.ReadToEnd().Split((char[])null,StringSplitOptions.RemoveEmptyEntries);
  string id=tokens[0];
  int amount=int.Parse(tokens[1]);
  // TODO: validate identifier prefix, suffix, and amount range.
  Console.WriteLine("INVALID");
 }
}`,hint:'Use id.StartsWith("TX-", StringComparison.Ordinal) and id.Length > 3, then check amount >= 1 && amount <= 10000.',samples:[{input:'TX-892 500',output:'VALID'},{input:'XX-892 500',output:'INVALID'}]},
 {id:'py-two-sum',track:'dsa',language:'python',title:'Find a pair with a target sum',scenario:'Given a series of integers, determine whether any two DIFFERENT positions add up to a target.',goal:'Read N, target, and N integers. Print YES when two distinct positions sum to the target; otherwise print NO. Aim for O(N) time using a hash set.',starter:`import sys
values=list(map(int,sys.stdin.read().split()))
n,target=values[:2]
nums=values[2:2+n]
# TODO: use a set of previously seen numbers.
print('NO')`,hint:'As you scan x, check whether (target - x) is already in a set, then add x.',samples:[{input:'5 9\n2 7 11 15 3',output:'YES'},{input:'4 8\n1 2 3 4',output:'NO'}]},
 {id:'js-brackets',track:'dsa',language:'javascript',title:'Validate balanced brackets',scenario:'A parser needs to reject an expression with improperly nested brackets.',goal:'Read a line containing only (), [] or {} brackets. Print VALID if every opener has a matching closer in the correct order; otherwise print INVALID. An empty line is valid.',starter:`const input=require('fs').readFileSync(0,'utf8').trim();
const stack=[];
// TODO: push opening brackets; on closing brackets check the last opener.
console.log('INVALID');`,hint:'Use a stack and a mapping like {")":"(","]":"[","}":"{"}. Return invalid for mismatches and check stack.length at the end.',samples:[{input:'{[()]}',output:'VALID'},{input:'([)]',output:'INVALID'}]},
 {id:'cs-binary-search',track:'dsa',language:'csharp',title:'Find first matching index in a sorted array',scenario:'A lookup routine must find the earliest position of a value in a sorted list, even when values repeat.',goal:'Read N, target, and N sorted integers. Print the zero-based index of the FIRST occurrence of target, or -1 if absent. Use binary search.',starter:`using System;
class Program {
 static void Main(){
  var data=Console.In.ReadToEnd().Split((char[])null,StringSplitOptions.RemoveEmptyEntries);
  int n=int.Parse(data[0]),target=int.Parse(data[1]);
  int[] a=new int[n];for(int i=0;i<n;i++)a[i]=int.Parse(data[i+2]);
  // TODO: binary search for the leftmost equal value.
  Console.WriteLine(-1);
 }
}`,hint:'Keep lo and hi. When a[mid] >= target, move hi left, recording mid if equal; otherwise move lo right.',samples:[{input:'6 4\n1 2 4 4 4 9',output:'2'},{input:'4 7\n1 2 3 4',output:'-1'}]}

];
