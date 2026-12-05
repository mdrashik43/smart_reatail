const today=new Date();today.setHours(0,0,0,0);
export const addDays=n=>{const d=new Date(today);d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
export const daysTo=s=>Math.round((new Date(s)-today)/864e5);
export const bdt=n=>'৳'+Math.round(n).toLocaleString('en-IN');
export const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);

const P=(id,name,sku,cat,sup,ret,cost,price,s30,batches)=>({id,name,sku,cat,sup,ret,cost,price,s30,batches,img:''});
export const seed=[
P(1,'Marie Biscuit 200g','BIS-001','Biscuits','Bengal Foods',true,28,35,240,[{no:'B100',qty:40,exp:addDays(-3)},{no:'B101',qty:300,exp:addDays(20)},{no:'B102',qty:500,exp:addDays(120)}]),
P(2,'Mango Juice 250ml','JUI-002','Beverages','Fresh Drinks Ltd',true,22,30,90,[{no:'M210',qty:400,exp:addDays(25)}]),
P(3,'Cola 500ml','SOD-003','Beverages','Fresh Drinks Ltd',true,30,40,600,[{no:'C330',qty:500,exp:addDays(40)}]),
P(4,'UHT Milk 1L','MLK-004','Dairy','Dhaka Dairy',false,95,115,300,[{no:'D401',qty:200,exp:addDays(6)},{no:'D402',qty:400,exp:addDays(90)}]),
P(5,'Potato Chips 60g','SNK-005','Snacks','Crunch Co',false,18,25,60,[{no:'S512',qty:350,exp:addDays(35)}]),
P(6,'Tomato Sauce 340g','SAU-006','Grocery','Bengal Foods',true,70,95,30,[{no:'T601',qty:150,exp:addDays(45)}]),
P(7,'Instant Noodles 4pk','NDL-007','Grocery','Crunch Co',false,20,28,420,[{no:'N701',qty:600,exp:addDays(60)}])];

/* Risk per batch: demand is allocated to batches in expiry order (FEFO). */
export function analyse(products){
  const rows=[];
  products.forEach(p=>{
    const vel=p.s30/30;let used=0;
    [...p.batches].sort((a,b)=>a.exp.localeCompare(b.exp)).forEach(b=>{
      if(b.qty<=0)return;const d=daysTo(b.exp);
      if(d<0){rows.push({p,b,d,vel,level:'Expired',sellable:0,atRisk:b.qty,ratio:1,exposure:b.qty*p.cost});return}
      const avail=Math.max(0,vel*d-used),sellable=Math.min(b.qty,Math.floor(avail));used+=sellable;
      const atRisk=b.qty-sellable,ratio=atRisk/b.qty;
      const level=atRisk===0?'Safe':(ratio>=.5||d<=7)?'High':ratio>=.2?'Medium':'Low';
      rows.push({p,b,d,vel,level,sellable,atRisk,ratio,exposure:atRisk*p.cost});
    });
  });
  return rows;
}

export function recs(rows,cfg={slowPerDay:2.5,minMargin:0}){
  const mm=cfg.minMargin||0,slow=cfg.slowPerDay??2.5,out=[];
  rows.filter(r=>r.level!=='Safe'&&r.level!=='Expired').forEach(r=>{
    const {p,b,d,atRisk,ratio,vel}=r,why=`${b.qty} units of batch ${b.no} expire in ${d} days. At ${vel.toFixed(1)} units/day, only ~${r.sellable} will sell in time, leaving ${atRisk} at risk (${Math.round(ratio*100)}%), or ${bdt(r.exposure)} at cost.`;
    const maxDepth=Math.floor((1-p.cost*(1+mm/100)/p.price)*100);
    if(p.ret&&d>=10&&ratio>=.5)out.push({r,type:'Supplier return',title:`Request return of ${atRisk} × ${p.name}`,why:why+` ${p.sup} accepts returns, and ${d} days is enough to process one. Recovers up to ${bdt(atRisk*p.cost)} in credit.`});
    if(d>14&&ratio>=.2&&maxDepth>=5){const depth=Math.max(5,Math.min(maxDepth,Math.round(ratio*45)));out.push({r,type:'Discount',title:`Discount ${p.name} by ${depth}% (${bdt(p.price*(1-depth/100))} per unit)`,why:why+` Discount is capped at ${maxDepth}% so the price stays above the ${bdt(p.cost)} unit cost${mm?` plus a ${mm}% minimum margin`:''}.`})}
    if(d<=14||ratio<.2)out.push({r,type:'Prioritise',title:`Push ${p.name} batch ${b.no} to the front of sales`,why:why+` Selling it first (FEFO) and placing it at the counter is cheaper than discounting.`});
    const partner=rows.find(x=>x.p.cat!==p.cat&&x.level==='Safe'&&x.p.s30>=300);
    if(vel<slow&&partner)out.push({r,type:'Bundle',title:`Bundle ${p.name} with ${partner.p.name}`,why:`${p.name} moves slowly (${vel.toFixed(1)}/day) while ${partner.p.name} is a fast mover (${(partner.p.s30/30).toFixed(0)}/day) with healthy shelf life. Bundling pulls the slow item along with the fast one. ${atRisk} units are at risk.`});
  });
  return out;
}

/* Weekly-pattern projection of sample sales. Not a trained model. */
const WK=[1.08,1,.95,.97,1.03,1.15,.82];
export function forecast(products){
  const base=sum(products,p=>p.s30)/30;
  const dow=i=>{const d=new Date(today);d.setDate(d.getDate()+i);return d.getDay()};
  const noise=i=>Math.sin(i*12.9898)*.04+Math.sin(i*4.1)*.03;
  const hist=[],fc=[];
  for(let i=-29;i<=0;i++)hist.push(Math.round(base*WK[dow(i)]*(1+noise(i))));
  for(let i=1;i<=30;i++){const v=base*WK[dow(i)];fc.push({v,lo:v*.94,hi:v*1.06})}
  return {hist,fc,total:Math.round(sum(fc,c=>c.v)),lo:Math.round(sum(fc,c=>c.lo)),hi:Math.round(sum(fc,c=>c.hi))};
}
