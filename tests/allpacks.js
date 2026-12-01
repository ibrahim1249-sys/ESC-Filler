const fs=require('fs');const JSZip=require('/home/claude/v2src/node_modules/jszip');
const R=require('/home/claude/v2src/report.js');const P=require('/home/claude/v2src/packs.js');
(async()=>{let n=0;for(const pack of Object.keys(P.PACKS)){const ck=P.CHECKLISTS[P.pack(pack).checklist];
 const it={control:'silt_fence',location:'East side',condition:'maint',issues:['sed'],offsite:'none',ref:'N1'};it.description=P.draftDescription(it);it.action=P.draftAction(it);it.priority=P.defaultPriority(it);it.due=P.dueDate('2026-11-30',pack,it.priority);
 const r={company:{name:'Test Co'},inspector:{name:'A B',title:'EIT'},site:{jobNo:'1',name:'Test',pack},visit:{date:'2026-11-30',reason:'Routine',checklist:ck.items.map(()=>({a:'Yes'})),closing:'In compliance'},previous:[],items:[it]};
 const b=await R.buildReport(JSZip,r); if(b.length<3000) throw pack; n++;}
 console.log('built',n)})().catch(e=>{console.error('FAIL',e);process.exit(1)});
