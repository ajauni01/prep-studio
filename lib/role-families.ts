/** Role families are starting points, not restrictions. A candidate can enter any job title. */
export const ROLE_FAMILIES = [
  {id:'software', label:'Software engineering', example:'Software Engineer', topics:['Problem solving','APIs and databases','Debugging','Programming fundamentals','Testing'], skills:['C#','.NET','JavaScript','SQL','React']},
  {id:'gis', label:'GIS & geospatial', example:'GIS Technician / GIS Developer', topics:['Coordinate systems and projections','ArcGIS Pro workflows','Spatial joins and geoprocessing','Data quality and topology','Cartographic design','ArcGIS Maps SDK and automation'], skills:['ArcGIS Pro','ArcGIS Online','ArcGIS Maps SDK for JavaScript','Python','SQL','QGIS']},
  {id:'devops', label:'DevOps, cloud & SRE', example:'DevOps Engineer', topics:['CI/CD pipelines','Docker and Kubernetes','Terraform and infrastructure as code','Cloud networking','Observability and incident response','Secrets and IAM'], skills:['AWS','Azure','Docker','Kubernetes','Terraform','GitHub Actions']},
  {id:'cybersecurity', label:'Cybersecurity', example:'Security Analyst', topics:['Threat modeling','SIEM alerts and incident triage','Identity and access management','Vulnerability management','Networking and security controls','Incident communication'], skills:['SIEM','Wireshark','Linux','Networking','IAM','Python']},
  {id:'data', label:'Data, analytics & AI', example:'Data Analyst', topics:['SQL queries and joins','Data cleaning and validation','Dashboards and metrics','ETL pipelines','Statistics','Data quality'], skills:['SQL','Python','Power BI','Excel','Tableau','PostgreSQL']},
  {id:'it', label:'IT, networks & support', example:'IT Support Specialist', topics:['Network troubleshooting','Operating systems','Identity and permissions','End-user support','Ticket triage','Service management'], skills:['Windows Server','Linux','Active Directory','Networking','Microsoft 365','ITIL']},
  {id:'product', label:'Product, operations & business', example:'Product Analyst', topics:['Stakeholder communication','Prioritization and trade-offs','Process improvement','Requirements gathering','Metrics and reporting','Customer scenarios'], skills:['Excel','SQL','Jira','Agile','Process mapping','Analytics']},
  {id:'custom', label:'Other / custom profession', example:'Your specific job title', topics:['Role responsibilities','Domain knowledge','Practical judgment','Workplace scenarios','Communication','Ethical decisions'], skills:[]}
] as const;
export type RoleFamilyId = typeof ROLE_FAMILIES[number]['id'];
/** Narrow an unknown saved or submitted role family to a supported identifier. */
export function isRoleFamily(value:unknown):value is RoleFamilyId {return typeof value==='string'&&ROLE_FAMILIES.some(t=>t.id===value);}
/** Pick a starting family from job-title keywords or use custom practice for an unmatched title. */
export function inferRoleFamily(title:string):RoleFamilyId {
 const r=title.toLowerCase();
 if(/gis|geospatial|geomatics|cartograph|remote sensing|spatial|geograph/.test(r))return 'gis';
 if(/devops|site reliability|\bsre\b|cloud engineer|platform engineer|infrastructure/.test(r))return 'devops';
 if(/cyber|security analyst|penetration|soc analyst|infosec|information security|threat hunter/.test(r))return 'cybersecurity';
 if(/data analyst|data scientist|data engineer|business intelligence|analytics|machine learning/.test(r))return 'data';
 if(/network admin|network engineer|it support|help desk|systems admin|desktop support|it technician/.test(r))return 'it';
 if(/product manager|project manager|business analyst|operations analyst|marketing|sales|recruiter/.test(r))return 'product';
 if(/software|developer|programmer|frontend|front.end|back.end|full.stack|\b\.net\b|\bjava\b/.test(r))return 'software';
 return 'custom';
}
/** Look up a family's labels and topics, falling back to the general-purpose entry. */
export function roleFamilyDetails(id:RoleFamilyId){return ROLE_FAMILIES.find(r=>r.id===id)||ROLE_FAMILIES[ROLE_FAMILIES.length-1];}
/** Describe role-appropriate topics and when hands-on coding belongs in a generated assessment. */
export function roleGuidance(id:RoleFamilyId,role:string):string {
 const family=roleFamilyDetails(id);
 const handsOn= id==='software'||id==='devops'||id==='data'||(id==='gis'&&/developer|engineer|programmer|automation/i.test(role));
 return `Profession: ${family.label}; job title: ${role}. Realistic practice topics: ${family.topics.join('; ')}. Include practical decisions, role vocabulary, troubleshooting and communication. ${handsOn?'Include a modest number of hands-on implementation, scripting or troubleshooting exercises when required by the job posting.':'Do NOT force algorithms, live programming, or software architecture interviews unless the posted position explicitly requires them. Use knowledge checks, practical workflows and scenario judgment instead.'} Avoid claiming any unverified employer question was actually asked.`;
}
