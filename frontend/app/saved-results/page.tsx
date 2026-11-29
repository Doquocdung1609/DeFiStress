"use client";
import {useEffect,useState} from "react";
import {ProductNavigation} from "../components/ProductNavigation";
import {api,API_URL,tokenQuantity} from "@/lib/api";
import type {SavedAaveRun} from "../components/ScenarioComparison";
type Row={id:string;type:string;name:string;date:string;status:string;summary:string;link:string;zip:string};
export default function SavedResults(){const [rows,setRows]=useState<Row[]>([]),[filter,setFilter]=useState("ALL"),[errors,setErrors]=useState<string[]>([]),[loading,setLoading]=useState(true);
useEffect(()=>{let active=true;void Promise.allSettled([api<SavedAaveRun[]>("/api/v1/runs?limit=200"),api<Array<{id:string;experiment_type:string;created_at:string;status:string}>>("/api/v1/terra/demo/runs")]).then(([a,t])=>{if(!active)return;const items:Row[]=[];const messages:string[]=[];if(a.status==="fulfilled")for(const r of a.value)items.push({id:r.id,type:r.mode==="MONTE_CARLO"?"MC":"AAVE",name:String(r.scenario.name),date:r.created_at,status:r.status,summary:`Snapshot ${r.snapshot_id} · ${r.mode==="MONTE_CARLO"?"Monte Carlo":`Nợ thanh lý ${tokenQuantity(r.metrics.total_liquidated_debt_usdc)} USDC`}`,link:`/results/${r.id}`,zip:`/api/v1/runs/${r.id}/export`});else messages.push("Không tải được lịch sử Aave: "+String(a.reason));if(t.status==="fulfilled")for(const r of t.value)items.push({id:r.id,type:r.experiment_type==="WARNING_SYNTHETIC"?"WARNING":"EXIT",name:r.experiment_type==="WARNING_SYNTHETIC"?"Cảnh báo B0–B3 giả định":"Phương án thoát vị thế giả định",date:r.created_at,status:r.status,summary:"Đầu vào người dùng · kết quả đã lưu",link:`/terra/demo-runs?run=${r.id}`,zip:`/api/v1/terra/demo/runs/${r.id}/export`});else messages.push("Không tải được lịch sử Terra: "+String(t.reason));setRows(items.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)));setErrors(messages);setLoading(false);});return()=>{active=false;};},[]);
const [query,setQuery]=useState("");
const [page,setPage]=useState(0);
const [demoOnly,setDemoOnly]=useState(false);
const [marked,setMarked]=useState<Record<string,boolean>>({});
useEffect(()=>{
 const frame=requestAnimationFrame(()=>{
   try { setMarked(JSON.parse(localStorage.getItem("defi-presentation-runs") ?? "{}")); } catch { /* Invalid local preferences. */ }
 });
 return ()=>cancelAnimationFrame(frame);
},[]);
const filtered=rows.filter(r=>(filter==="ALL"||r.type===filter)&&(!demoOnly||marked[r.id])&&`${r.name} ${r.id}`.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi")));
return <div className="shell"><ProductNavigation/><main><header className="topbar"><h1>Kết quả đã lưu</h1></header><section className="content"><p>Mở lại và xuất những lượt chạy được lưu trong database của phiên bản này. Hiển thị tối đa 200 lượt Aave gần nhất; không xóa các lượt cũ.</p><div className="presetRow">{[["ALL","Tất cả"],["AAVE","Aave"],["MC","Monte Carlo"],["WARNING","Cảnh báo Terra"],["EXIT","Phương án Exit"]].map(([id,label])=><button className={filter===id?"selected":""} key={id} onClick={()=>{setFilter(id);setPage(0);}}>{label}</button>)}</div>{errors.map(e=><p role="alert" key={e}>{e}</p>)}{loading?<p>Đang tải lịch sử…</p>:<section className="panel"><label>Tìm kết quả<input value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
<label><input type="checkbox" checked={demoOnly} onChange={e=>{setDemoOnly(e.target.checked);setPage(0);}}/>Chỉ lượt đánh dấu trình diễn</label>
<div className="tableWrap"><table><thead><tr><th>Thời gian</th><th>Kịch bản</th><th>Nguồn và kết quả</th><th>Thao tác</th></tr></thead><tbody>{filtered.slice(page*15,page*15+15).map(r=><tr key={r.id}><td>{new Date(r.date).toLocaleString("vi-VN")}</td><td>{r.name}<small>{r.status==="COMPLETE"?"Đã hoàn thành":r.status}</small></td><td>{r.summary}</td><td><button aria-pressed={!!marked[r.id]} onClick={()=>{const next={...marked,[r.id]:!marked[r.id]};setMarked(next);setPage(0);localStorage.setItem("defi-presentation-runs",JSON.stringify(next));}}>{marked[r.id]?"Bỏ đánh dấu demo":"Đánh dấu demo"}</button> <a href={r.link}>Mở kết quả</a>{r.status==="COMPLETE"&&<> · <a href={API_URL+r.zip}>Tải ZIP</a></>}</td></tr>)}</tbody></table></div><p>{filtered.length} kết quả</p><button disabled={page===0} onClick={()=>setPage(page-1)}>Trang trước</button> <button disabled={(page+1)*15>=filtered.length} onClick={()=>setPage(page+1)}>Trang sau</button>{rows.length===0&&<p>Chưa có lượt chạy. Bắt đầu từ Aave hoặc thử B0–B3 ở Terra.</p>}</section>}</section></main></div>;
}
