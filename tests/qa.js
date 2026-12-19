// DataPilot QA suite.  Usage: node tests/qa.js [path/to/datapilot_sql_studio.html]
const fs=require('fs'),vm=require('vm'),path=require('path');
const file=process.argv[2]||path.join(__dirname,'..','datapilot_sql_studio.html');
const html=fs.readFileSync(file,'utf8'),code=html.split('<script>')[1].split('</script>')[0];
const stub=()=>new Proxy(function(){},{get:(t,k)=>k==='value'?'':k==='length'?0:k===Symbol.toPrimitive?()=>'':k==='then'?undefined:stub(),set:()=>true,apply:()=>stub()});
const ls={v:null};
const ctx={document:{querySelector:()=>stub(),querySelectorAll:()=>[],createElement:()=>stub(),body:stub(),documentElement:{dataset:{}}},localStorage:{getItem:()=>ls.v,setItem(){}},crypto:{randomUUID:()=>'id'+Math.random().toString(36).slice(2)},navigator:{},URL:{},Blob:function(){},alert(){},FileReader:function(){},console};
vm.createContext(ctx);vm.runInContext(code,ctx);
const ev=s=>{try{return vm.runInContext(s,ctx)}catch(e){return 'ERR: '+e.message}};
const demo=ev('schema().id'),R=[];
const rec=(area,name,ok,info)=>R.push({area,name,ok,info:String(info).slice(0,230)});
const all=(s,...re)=>re.every(r=>r.test(s));
ev(`globalThis.Q=(t,d)=>{state.dialect=d||'postgres';const p=interpret(t);return p?planSQL(p).sql.replace(/\\n\\s*/g,' '):'NULL'}`);
const useDemo=()=>ev(`state.activeSchema=${JSON.stringify(demo)};state.dialect='postgres'`);
const nl=(area,name,txt,...re)=>{useDemo();const s=ev(`Q(${JSON.stringify(txt)})`);rec(area,name,all(s,...re),s)};
// ---- 3. Natural language
nl('NL-basic','salary > 50000','employees with salary greater than 50000',/WHERE t\.salary > 50000/);
nl('NL-basic','find Tyler in name','find Tyler in name',/LIKE '%tyler%'/);
nl('NL-basic','names containing Tyler','find employees names containing Tyler',/LIKE '%tyler%'/);
nl('NL-basic','sort desc','sort employees by salary descending',/ORDER BY t\.salary DESC/);
nl('NL-basic','sort asc','sort employees by salary ascending',/ORDER BY t\.salary ASC/);
nl('NL-basic','count','count employees',/COUNT\(\*\)/);
nl('NL-basic','average salary','calculate average salary of employees',/AVG\(t\.salary\)/);
nl('NL-basic','avg per department','average salary per department',/AVG\(t\.salary\)[\s\S]*FROM "employees"[\s\S]*GROUP BY/);
nl('NL-basic','group by department (no aggregate)','group employees by department',/GROUP BY/);
nl('NL-basic','only name and email','show only first name and email of employees',/SELECT t\.first_name, t\.email/);
nl('NL-compound','filter+group+avg+count+sort','Find all employees with salary greater than 50000, group them by department, calculate average salary, count employees, and sort by average salary descending.',/salary > 50000/,/GROUP BY/,/AVG\(/,/COUNT\(/,/ORDER BY[^;]*DESC/);
nl('NL-chained','dependent steps','Get all completed orders first, calculate total revenue per customer, classify customers based on revenue, filter Premium customers, and sort by total revenue descending.',/completed/i,/SUM\(/,/CASE/,/HAVING|WITH/i);
for(const q of ['find recent records','get high-value customers','show active employees','find similar names','get the top-performing department','show the previous period']){useDemo();const n=ev(`(interpret(${JSON.stringify(q)})||{notes:[]}).notes.join(' ')`);rec('NL-ambiguous',q,/clarif|define|which|threshold/i.test(n),n||'(silently returned a plain SELECT)')}
for(const q of ['sort by descending salary','order salary from highest to lowest','show highest salaries first','arrange employees by salary in descending order'])nl('NL-variants',q,q.includes('employees')?q:'employees '+q,/ORDER BY t\.salary DESC/);
nl('NL-negative','exclude inactive','exclude inactive employees',/(<>|NOT|!=)[^;]*inactive/i);
nl('NL-negative','no NULL values','employees salary do not include NULL values',/IS NOT NULL/);
nl('NL-negative','remove duplicate customers','remove duplicate customers',/DISTINCT/);
nl('NL-negative','exclude orders below 1000','exclude orders below 1000',/(>= 1000|NOT[^;]*< 1000)/);
nl('NL-negative','except HR','return everyone except employees in HR',/(<>|NOT)[^;]*hr/i);
nl('NL-nospace','sal>50k','employees sal>50k',/salary > 50000/);
useDemo();
rec('NL-conversation','follow-up "only …" adds to the previous query',ev(`(()=>{const a=interpret('employees where first_name starts with A'),b=interpret('only salary above 50000',a.table);return mergePlan(a,b).filters.length})()`)===2,'merge of two instructions');
rec('NL-conversation','"actually, make it ascending" updates the sort',ev(`(()=>{const a=interpret('employees sorted by salary descending'),b=interpret('actually make it ascending',a.table);return mergePlan(a,b).order.dir+'|'+b.followUp})()`)==='ASC|true','follow-up flips ORDER BY');
nl('NL-conversation','"employees in HR" (value without column)','Find employees in HR',/department_name\) = 'hr'/);
// ---- 11. Schema independence
const mk=(id,t)=>ev(`state.schemas.push({id:'${id}',name:'${id}',dialect:'postgres',tables:${JSON.stringify(t)},relations:[]});state.activeSchema='${id}'`);
mk('A',[{name:'staff',columns:[['staff_id','INT','PK'],['full_name','TEXT',''],['pay','NUMERIC',''],['joined','DATE','']]},{name:'units',columns:[['unit_id','INT','PK'],['unit_name','TEXT','']]}]);
rec('Schema','A: own tables',all(ev(`Q('staff pay above 50k')`),/FROM "staff"/,/t\.pay > 50000/),ev(`Q('staff pay above 50k')`));
mk('B',[{name:'products',columns:[['product_id','INT','PK'],['title','TEXT',''],['price','NUMERIC','']]},{name:'orders',columns:[['order_id','INT','PK'],['placed_on','DATE',''],['total','NUMERIC','']]}]);
rec('Schema','B: own tables',all(ev(`Q('products with price above 20')`),/FROM "products"/,/t\.price > 20/),ev(`Q('products with price above 20')`));
mk('C',[{name:'inventory',columns:[['item_id','INT','PK'],['sku','TEXT',''],['qty','INT','']]},{name:'transactions',columns:[['txn_id','INT','PK'],['amount','NUMERIC',''],['txn_date','DATE','']]}]);
rec('Schema','C: own tables + date',all(ev(`Q('transactions amount above 500 last month')`),/FROM "transactions"/,/t\.amount > 500/,/t\.txn_date >=/),ev(`Q('transactions amount above 500 last month')`));
ev(`state.activeSchema='A'`);rec('Schema','no metadata bleed after switching back',!/employees|salary/.test(ev(`Q('show staff')`)),ev(`Q('show staff')`));
const interp=code.slice(code.indexOf('function interpret('),code.indexOf('function anc('));
rec('Schema','no hardcoded demo names in interpreter',!/employees|salary|department_id/.test(interp),'static scan of interpret()..anc()');
// ---- 6/7. CASE + JOIN builder
useDemo();
const adv=o=>ev(`state.adv=Object.assign({sid:schema().id,table:'employees',joins:[],sel:[],where:[],cases:[]},${JSON.stringify(o)});advSQL();state.sql`);
let s=adv({cases:[{alias:'band',node:{whens:[{col:'t.salary',op:'>=',val:'100000',then:{v:"'High'"}},{col:'t.salary',op:'>=',val:'50000',then:{v:"'Medium'"}}],else:{v:"'Entry'"}}}]});
rec('CASE','multi-WHEN order + ELSE',all(s,/WHEN t\.salary >= 100000 THEN 'High'[\s\S]*WHEN t\.salary >= 50000 THEN 'Medium'[\s\S]*ELSE 'Entry'/),s.replace(/\n\s*/g,' '));
s=adv({cases:[{alias:'x',node:{whens:[{col:'t.job_title',op:'=',val:'IT',then:{whens:[{col:'t.salary',op:'>',val:'50000',then:{v:"'Senior IT'"}}],else:{v:"'Junior IT'"}}}],else:{v:"'Other Department'"}}}]});
rec('CASE','nested CASE balanced',(s.match(/\bCASE\b/g)||[]).length===2&&(s.match(/\bEND\b/g)||[]).length===2,s.replace(/\n\s*/g,' '));
s=adv({cases:[{alias:'x',node:{whens:[{col:'t.employment_status',op:'=',val:'Active',then:{v:"'Available'"}},{col:'t.salary',op:'IS NULL',val:'',then:{v:"'n/a'"}}],else:{v:'NULL'}}}]});
rec('CASE','text literal quoting + IS NULL',all(s,/employment_status = 'Active'/,/salary IS NULL/),s.replace(/\n\s*/g,' '));
rec('CASE','CASE inside WHERE / ORDER BY / SUM(CASE…)',/WHERE[\s\S]{0,40}CASE|ORDER BY[\s\S]{0,40}CASE/.test(code.slice(code.indexOf('function advSQL')))&&false,'MISSING: CASE can only be added as a SELECT column');
s=adv({joins:[{type:'LEFT JOIN',table:'departments',left:'t.department_id',right:'j1.department_id'},{type:'CROSS JOIN',table:'customers',left:'',right:''}]});
rec('JOIN','multi + CROSS (no ON)',all(s,/LEFT JOIN "departments" j1 ON t\.department_id = j1\.department_id/,/CROSS JOIN "customers" j2;?\s*$/),s.replace(/\n\s*/g,' '));
s=adv({joins:[{type:'INNER JOIN',table:'employees',left:'t.employee_id',right:'j1.employee_id'}]});rec('JOIN','self join aliases',/JOIN "employees" j1/.test(s),s.replace(/\n\s*/g,' '));
ev(`state.dialect='mysql'`);s=adv({joins:[{type:'FULL OUTER JOIN',table:'departments',left:'t.department_id',right:'j1.department_id'}]});
rec('JOIN','FULL OUTER JOIN is not emitted for MySQL',!/FULL OUTER JOIN/.test(s),s.replace(/\n\s*/g,' '));useDemo();
rec('JOIN','SEMI / ANTI joins, composite-key ON',/SEMI|ANTI/.test(code.slice(code.indexOf('const JT='),code.indexOf('const JT=')+200)),'MISSING: only INNER/LEFT/RIGHT/FULL/CROSS with a single ON pair');
// ---- 14. Dialects
const D={postgres:/LIMIT 5/,mysql:/LIMIT 5/,sqlite:/LIMIT 5/,sqlserver:/TOP 5\b|ORDER BY[\s\S]*FETCH NEXT 5/,oracle:/FETCH FIRST 5 ROWS ONLY/,db2:/FETCH FIRST 5 ROWS ONLY/};
for(const d in D){useDemo();const a=ev(`Q('top 5 employees',${JSON.stringify(d)})`);rec('Dialect','row limit: '+d,D[d].test(a),a)}
const DT={postgres:/date_trunc/,mysql:/DATE_SUB\(CURDATE/,sqlserver:/DATEFROMPARTS/,sqlite:/date\('now'/,oracle:/ADD_MONTHS|TRUNC\(SYSDATE/,db2:/CURRENT DATE/};
for(const d in DT){useDemo();const a=ev(`Q('employees hired last month',${JSON.stringify(d)})`);rec('Dialect','date arithmetic pattern: '+d+' (not executed)',DT[d].test(a),a)}
useDemo();
// ---- 15. Security
let r=ev(`caseCondition('x','IN',"1); DROP TABLE t; --")`);rec('Security','IN-list injection rejected/escaped',/ERR/.test(r)||!/;|DROP/i.test(String(r).replace(/'(?:[^']|'')*'/g,"''")),r);
r=ev(`caseCondition('x','BETWEEN',"1 AND 2; DROP TABLE t")`);rec('Security','BETWEEN injection rejected/escaped',/ERR/.test(r)||!/;|DROP/i.test(String(r).replace(/'(?:[^']|'')*'/g,"''")),r);
rec('Security','identifier quote escaping',ev(`quote('a"b')`)==='"a""b"',ev(`quote('a"b')`));
nl('Security',"value with apostrophe is escaped","employees where first_name is O'Brien",/o''brien/i);
nl('Security','LIKE wildcard escaped','employees first_name contains 100%',/\\%|ESCAPE/);
nl('Security','stacked statement not emitted','employees where first_name is x; DROP TABLE employees',/^(?!.*DROP)/);
rec('Security','output HTML escaping',!/</.test(ev(`esc('<img src=x onerror=alert(1)>')`)),ev(`esc('<img src=x onerror=alert(1)>')`));
ls.v='{bad json';rec('Security','corrupted localStorage does not crash',!/^ERR/.test(String(ev('showConnections()'))),String(ev('showConnections()')));ls.v=null;
rec('Security','Content-Security-Policy present',/Content-Security-Policy/.test(html),'no CSP meta tag');
rec('Security','destructive SQL flagged by validator',/Destructive/.test(JSON.stringify(ev(`validateText('DELETE FROM employees;','postgres')`))),JSON.stringify(ev(`validateText('DELETE FROM employees;','postgres')`)));
// ---- 4. Parser / validator
rec('Parser','validator ignores parentheses inside strings',ev(`(()=>{const v=validateText("SELECT ')' AS x FROM t;",'postgres');return JSON.stringify(v)})()`).indexOf('Unbalanced')<0,ev(`JSON.stringify(validateText("SELECT ')' AS x FROM t;",'postgres'))`));
rec('Parser','real SQL parser / AST (SELECT, CTE, window, UNION…)',/function parseSQL|function parseSelect/.test(code),'MISSING: only CREATE TABLE is parsed; validator is regex based');
// ---- 12/13. Import / export
const imp=sql=>ev(`(()=>{try{const r=importSQL(${JSON.stringify(sql)});const s=schema();return JSON.stringify({r,t:s.tables.map(x=>x.name+':'+x.columns.map(c=>c[0]+(c[2]?'/'+c[2]:'')).join('|')),rel:(s.relations||[]).length,rows:Object.fromEntries(Object.entries(state.results||{}).map(([k,v])=>[k,v.length]))})}catch(e){return 'ERR '+e.message}})()`);
let o=imp("-- c\nCREATE TABLE d (id INT PRIMARY KEY, name TEXT);\nCREATE TABLE a (id INT PRIMARY KEY, nm VARCHAR(10), -- note\n dept_id INT, FOREIGN KEY (dept_id) REFERENCES d(id)) ENGINE=InnoDB;\nINSERT INTO d (id,name) VALUES (1,'x');");rec('Import','2 tables, inline FK, comments, ENGINE suffix',/"d:/.test(o)&&/"rel":1/.test(o)&&/\ba:/.test(o),o);
o=imp("CREATE TABLE d (id INT, name TEXT);\nINSERT INTO d VALUES (1,'x'),(2,'y');");rec('Import','INSERT without column list',/"d":2/.test(o),o);
o=imp("CREATE TABLE d (id INT);\nCREATE TABLE a (id INT, d_id INT);\nALTER TABLE a ADD CONSTRAINT fk FOREIGN KEY (d_id) REFERENCES d(id);");rec('Import','ALTER TABLE ADD FOREIGN KEY',/"rel":1/.test(o),o);
o=imp("CREATE TABLE a (x INT, y INT, PRIMARY KEY (x,y));");rec('Import','composite PRIMARY KEY flagged',/x\/PK\|y\/PK/.test(o),o);
o=imp("CREATE TABLE `public`.`users` (`id` INT, `name` TEXT);");rec('Import','backtick / schema-qualified names',/"users:id\|name"/.test(o),o);
o=imp("INSERT INTO t (a) VALUES ('x');");rec('Import','invalid / no-CREATE file reports an error',/^ERR/.test(o),o);
o=imp("CREATE TABLE t (a TEXT);\nINSERT INTO t (a) VALUES ('x;y');");rec('Import','semicolon inside string value',/"t":1/.test(o),o);
rec('Import','CSV / JSON / XML / Excel formats',/xml|xlsx/i.test(code.slice(code.indexOf('function processImport'),code.indexOf('function showTablePreview'))),'XML and Excel import are MISSING (SQL/JSON/CSV only)');
rec('Export','CSV / XML / Excel / data-only exports',/csv|xml|xlsx/i.test(code.slice(code.indexOf('function downloadExport'),code.indexOf('function combineWorkflow'))),'MISSING: export is SQL text or JSON (schemas/project) only; row data is not exported');
// ---- 16. Performance (Node, not a browser)
const T0=()=>process.hrtime.bigint(),ms=t=>Number(process.hrtime.bigint()-t)/1e6;
ev(`state.schemas.push({id:'big',name:'big',dialect:'postgres',tables:Array.from({length:500},(_,i)=>({name:'tbl'+i,columns:Array.from({length:20},(_,j)=>['col'+j,j%4?'VARCHAR(50)':'INTEGER',j===0?'PK':''])})),relations:[]});state.activeSchema='big'`);
let t=T0();for(let i=0;i<20;i++)ev(`planSQL(interpret('show tbl250 where col5 starts with a'))`);const p1=ms(t)/20;
t=T0();for(let i=0;i<20;i++)ev(`taCalc({value:"show '",selectionStart:6})`);const p2=ms(t)/20;
ev(`state.activeSchema=${JSON.stringify(demo)}`);
const rows=Array.from({length:10000},(_,i)=>`(${i},'name ${i}')`).join(',\n');const big=`CREATE TABLE big (id INT, name TEXT);\nINSERT INTO big (id,name) VALUES ${rows};`;
const m0=process.memoryUsage().heapUsed;t=T0();o=imp(big);const p3=ms(t),mem=(process.memoryUsage().heapUsed-m0)/1048576;
t=T0();ev(`validateText(${JSON.stringify('SELECT 1 FROM t WHERE a=1\n'.repeat(5000))},'postgres')`);const p4=ms(t);
rec('Perf',`interpret+plan on 500 tables x 20 cols: ${p1.toFixed(1)} ms/query`,p1<200,'node '+process.version);
rec('Perf',`type-ahead over 10,000 columns: ${p2.toFixed(1)} ms/keystroke`,p2<50,'node '+process.version);
rec('Perf',`import 10,000 INSERT rows: ${p3.toFixed(0)} ms, +${mem.toFixed(1)} MB heap`,p3<3000&&/"big":10000/.test(o),o.slice(0,100));
rec('Perf',`validate 5,000-line SQL: ${p4.toFixed(1)} ms`,p4<500,'node '+process.version);
// ---- static capability checks (nothing executes SQL)
rec('Execution','run generated SQL against a database / result grid',/executeQuery|runQuery|fetch\(/.test(code),'MISSING: app generates SQL only; no execution engine (all "equivalent results" checks are BLOCKED)');
rec('Procedures','dialect-specific stored procedure generation',/CREATE (OR REPLACE )?PROCEDURE/i.test(code),'PARTIAL: static procedure draft only');
// ---- regression: features added earlier in the project
nl('Regression','month range','orders date between march to may 2026',/order_date >= '2026-03-01' AND t\.order_date < '2026-06-01'/);
nl('Regression','range + month CASE','orders between march 8 to last day of may 2025 if march then march sales then april then april sales else may',/EXTRACT\(MONTH FROM t\.order_date\) = 3 THEN 'march sales'/,/ELSE 'may'/,/>= '2025-03-08'/,/< '2025-06-01'/);
nl('Regression','salary-band CASE','employees if salary above 80000 then senior then salary above 50000 then mid else junior',/WHEN t\.salary > 80000 THEN 'senior'[\s\S]*WHEN t\.salary > 50000 THEN 'mid'/);
nl('Regression','relative date','employees hired last month',/date_trunc\('month'/);
// ---- report
const by={};R.forEach(x=>{(by[x.area]=by[x.area]||{p:0,f:0});x.ok?by[x.area].p++:by[x.area].f++});
fs.writeFileSync(path.join(__dirname,'qa-results.json'),JSON.stringify(R,null,1));
console.log(`TOTAL ${R.length}  PASS ${R.filter(x=>x.ok).length}  FAIL ${R.filter(x=>!x.ok).length}`);
console.log(Object.entries(by).map(([a,v])=>`${a}: ${v.p}/${v.p+v.f}`).join(' | '));
console.log('\nFAILURES');R.filter(x=>!x.ok).forEach(x=>console.log(`- [${x.area}] ${x.name}\n    ${x.info}`));
console.log('\nPERF',R.filter(x=>x.area==='Perf').map(x=>x.name).join(' ; '));
