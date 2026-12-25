import {useState} from 'react'
import {ScanText} from 'lucide-react'
import {lines,norm} from './engine'
import type {Ref,Bid} from './model'

export function rank(b:Bid,item:string){
 const terms=new Set(norm(item).split(' ').filter(t=>t.length>1))
 const refs=lines(b,'bptc')
 const docs=refs.map((r,i)=>new Set(norm(r.section+' '+r.text+' '+(refs[i+1]?.text||'')).split(' ')))
 const weights=[...terms].map(term=>({term,w:Math.log((docs.length+1)/(1+docs.filter(d=>d.has(term)).length))+1}))
 return docs.map((d,i)=>({ref:refs[i],score:weights.reduce((v,x)=>v+(d.has(x.term)?x.w:0),0),text:[refs[i].text,refs[i+1]?.text].join(' ').trim().slice(0,650)}))
 .sort((a,b)=>b.score-a.score).slice(0,3)
}
export function validateAnswer(answer:unknown,candidates:string[]){
 const v=answer as {index:number,quote:string}
 if(!v||!Number.isInteger(v.index)||typeof v.quote!=='string'||v.quote.trim().length<10||!candidates[v.index]?.includes(v.quote))return null
 return v
}
export function Assistant({bid,items,show}:{bid:Bid,items:{name:string}[],show:(r:Ref)=>void}){
 const [item,select]=useState(''),[msg,notify]=useState(''),[busy,working]=useState(false)
 const choices=item?rank(bid,item):[]
 async function check(){
  if(!confirm('Gửi tên hạng mục và các đoạn hiển thị đến SmartBot qua máy chủ đã cấu hình? Chỉ tiếp tục nếu đã được phép chia sẻ và đã loại thông tin nhạy cảm.'))return
  working(true)
  try{
   const candidates=choices.map(c=>c.text)
   const response=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({item,candidates})})
   if(!response.ok)throw Error()
   const answer=validateAnswer(await response.json(),candidates)
   notify(answer?'SmartBot gợi ý đoạn '+(answer.index+1)+' — “'+answer.quote+'”':'Chưa có bằng chứng kiểm chứng được. Cần duyệt tay.')
  }catch{notify('SmartBot chưa cấu hình hoặc không phản hồi. Có thể tiếp tục kiểm tra cục bộ.')}finally{working(false)}
 }
 if(!items.length)return null
 return <section className="card pad stack"><h3>Tìm đoạn liên quan</h3><small>Xếp hạng cục bộ theo từ khóa của BOQ.</small><select className="btn" value={item} disabled={busy} onChange={e=>{select(e.target.value);notify('')}}><option value="">Chọn hạng mục</option>{items.map(i=><option key={i.name}>{i.name}</option>)}</select>{choices.map((c,i)=><button className="snippet" key={i} onClick={()=>show(c.ref)}>{i+1}. {c.text}</button>)}{choices.length>0&&<button disabled={busy} className="btn" onClick={check}><ScanText/>{busy?'Đang kiểm tra…':'Hỏi VNPT SmartBot'}</button>}{msg&&<small>{msg}</small>}</section>
}

