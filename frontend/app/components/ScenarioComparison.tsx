"use client";
import { useEffect, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {api, money, percent, tokenQuantity, type Run} from "@/lib/api";
import {scenarioPresets} from "@/lib/scenario";
export type SavedAaveRun={id:string;scenario_id:string;snapshot_id:string;scenario:Record<string,string|number|null>;status:string;created_at:string;mode:string;metrics:Record<string,number|null>};
const presetLabels: Record<string,string> = {Baseline:"Cơ sở", Severe:"Khủng hoảng", "Low Liquidity":"Thiếu thanh khoản", Moderate:"Bất lợi", "V42 UI control grid_-40_90; fixed locked configuration":"Căng thẳng cực đoan"};
const labelFor = (name: unknown) => presetLabels[String(name)] ?? String(name);
const measures = [
  ["total_liquidated_debt_usdc", "Nợ thanh lý (USDC)", 1],
  ["bad_debt", "Nợ thiếu bảo đảm (USD)", 1],
  ["max_intrawave_liquidation_price_impact", "Tác động giá tức thời (%)", 100],
  ["cascade_depth", "Số vòng thanh lý", 1],
  ["cascade_amplification", "Hệ số khuếch đại (lần)", 1],
] as const;
type Comparison={runs:Array<{run_id:string;metrics:Record<string,number|null>;delta_vs_first:Record<string,number|null>}>};
export function ScenarioComparison({snapshotId}:{snapshotId:string}){
 const [runs,setRuns]=useState<SavedAaveRun[]>([]),[selected,setSelected]=useState<string[]>([]),[result,setResult]=useState<Comparison|null>(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const [query,setQuery]=useState("");
 const lock=useRef(false);const active=useRef(true);
 useEffect(()=>{active.current=true;void api<SavedAaveRun[]>("/api/v1/runs?limit=200").then(rows=>{if(active.current)setRuns(rows.filter(r=>r.snapshot_id===snapshotId&&r.status==="COMPLETE"&&r.mode==="DETERMINISTIC"));}).catch(e=>{if(active.current)setMessage(String(e));});return()=>{active.current=false;};},[snapshotId]);
 const compare=async(ids=selected)=>{if(ids.length<2||ids.length>4){setMessage("Chọn từ 2 đến 4 lượt chạy. Lượt chọn đầu tiên là cơ sở đối chiếu.");return;}const compared=await api<Comparison>("/api/v1/runs/compare",{method:"POST",body:JSON.stringify({run_ids:ids})});if(active.current)setResult(compared);};
 async function perform(action:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setMessage("");try{await action();}catch(e){if(active.current)setMessage(e instanceof Error?e.message:"Không thực hiện được so sánh.");}finally{lock.current=false;if(active.current)setBusy(false);}}
 async function quick(){const completed:SavedAaveRun[]=[];setResult(null);for(const name of ["Baseline","Severe","Low Liquidity"]){setMessage(`Đang chạy ${labelFor(name)} (${completed.length+1}/3)…`);const config=scenarioPresets[name];const scenario=await api<{id:string}>("/api/v1/scenarios",{method:"POST",body:JSON.stringify({...config,snapshot_id:snapshotId})});let run=await api<Run>("/api/v1/runs",{method:"POST",body:JSON.stringify({scenario_id:scenario.id,mode:"DETERMINISTIC"})});for(let i=0;i<120&&["RUNNING","PENDING"].includes(run.status);i++){await new Promise(r=>setTimeout(r,250));run=await api<Run>(`/api/v1/runs/${run.id}`);}if(run.status!=="COMPLETE")throw new Error(`${name}: ${run.error??run.status}. Scenario ${scenario.id} đã được lưu; chưa có kết quả so sánh hoàn chỉnh.`);completed.push({id:run.id,scenario_id:scenario.id,snapshot_id:snapshotId,scenario:config,status:run.status,mode:"DETERMINISTIC",created_at:new Date().toISOString(),metrics:run.result?.metrics??{}});if(!active.current)return;setRuns(old=>[...completed,...old.filter(x=>!completed.some(c=>c.id===x.id))]);}const ids=completed.map(x=>x.id);setSelected(ids);await compare(ids);setMessage("Đã chạy mới ba kịch bản trên cùng snapshot.");}
 const picked=selected.map(id=>runs.find(x=>x.id===id)).filter((r):r is SavedAaveRun=>!!r);

 const comparisonRows = result?.runs ?? [];
 const nameOf = (id: string) => labelFor(runs.find(run => run.id === id)?.scenario.name ?? id.slice(0, 8));
 const chart = ([key, label, scale]: typeof measures[number]) => <section className="panel" key={key}>
   <h3>{label}</h3>
   <div className="chart"><ResponsiveContainer width="100%" height="100%">
     <BarChart data={comparisonRows.map(run => ({ name: nameOf(run.run_id), value: run.metrics[key] == null ? null : run.metrics[key] * scale }))}>
       <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" interval={0} tick={{ fontSize: 11 }} /><YAxis />
       <Tooltip formatter={value => tokenQuantity(Number(value))} />
       <Bar name={label} dataKey="value" radius={[5, 5, 0, 0]}>
         {comparisonRows.map((row, index) => <Cell key={row.run_id} fill={["#0d9488", "#d65364", "#e59c31", "#6955d9"][index]} />)}
       </Bar>
     </BarChart>
   </ResponsiveContainer></div>
 </section>;
 return <>
   <section className="panel compareIntro">
     <div><h2>So sánh trên cùng nguồn dữ liệu</h2><p>Các lượt tất định đã hoàn thành · <code>{snapshotId}</code></p></div>
     <button className="primary" disabled={busy} onClick={() => void perform(quick)}>Chạy và so sánh ba kịch bản</button>
     {message && <p role="status">{message}</p>}
   </section>
   {picked.length > 0 && <div className="metricGrid">
     {picked.map(run => <article className="metricCard" key={run.id}>
       <p><a href={`/results/${run.id}`}>{labelFor(run.scenario.name)}</a></p>
       <strong>{run.metrics.total_liquidated_debt_usdc == null ? "—" : `${tokenQuantity(run.metrics.total_liquidated_debt_usdc)} USDC`}</strong>
       <small>{run.metrics.cascade_depth ?? "—"} vòng · giá WETH {run.scenario.shock_pct ?? "—"}%</small>
     </article>)}
   </div>}
   {result && <div className="twoCol">{measures.slice(0, 2).map(chart)}</div>}
   {picked.length > 0 && <section className="panel">
     <h3>Đối chiếu cấu hình và kết quả</h3>
     <div className="tableWrap"><table>
       <thead><tr><th scope="col">Chỉ tiêu</th>{picked.map(run => <th scope="col" key={run.id}>{nameOf(run.id)}</th>)}</tr></thead>
       <tbody>
         {[["shock_pct", "Cú sốc giá (%)"], ["liquidity_haircut_pct", "Giảm thanh khoản (%)"], ["gas_multiplier", "Chi phí giao dịch (lần)"], ["arbitrage_capacity_pct", "Arbitrage (%)"]].map(([key, label]) =>
           <tr key={key}><th scope="row">{label}</th>{picked.map(run => <td key={run.id}>{run.scenario[key] ?? "—"}</td>)}</tr>)}
         {result && ([
           ["Nợ đã thanh lý (USDC)", (m: Record<string, number | null>) => tokenQuantity(m.total_liquidated_debt_usdc)],
           ["Nợ thiếu bảo đảm (USD)", (m: Record<string, number | null>) => money(m.bad_debt)],
           ["Tác động giá tức thời", (m: Record<string, number | null>) => percent(m.max_intrawave_liquidation_price_impact)],
           ["Độ lệch sau arbitrage", (m: Record<string, number | null>) => percent(m.max_post_arbitrage_spread)],
           ["Số vòng", (m: Record<string, number | null>) => m.cascade_depth ?? "—"],
           ["Hệ số khuếch đại", (m: Record<string, number | null>) => tokenQuantity(m.cascade_amplification)],
         ] as const).map(([label, format]) =>
           <tr key={label}><th scope="row">{label}</th>{picked.map(run => <td key={run.id}>{format(comparisonRows.find(row => row.run_id === run.id)?.metrics ?? {})}</td>)}</tr>)}
       </tbody>
     </table></div>
     {result && <ul>{comparisonRows.slice(1).map(run => <li key={run.run_id}>
       {nameOf(run.run_id)}: nợ thanh lý chênh {tokenQuantity(run.delta_vs_first.total_liquidated_debt_usdc)} USDC so với {nameOf(comparisonRows[0].run_id)}.
     </li>)}</ul>}
   </section>}
   {result && <details className="panel"><summary>Biểu đồ tác động giá, số vòng và khuếch đại</summary><div className="twoCol">{measures.slice(2).map(chart)}</div></details>}
   <details className="panel">
     <summary>Chọn 2–4 lượt trong lịch sử</summary>
     <label className="formField">Tìm theo tên hoặc mã<input value={query} onChange={event => setQuery(event.target.value)} /></label>
     <p>{runs.length ? "Hiển thị tối đa 24 kết quả phù hợp trong 200 lượt gần nhất." : "Chưa có lượt chạy tương thích."}</p>
     <div className="runChips">{runs.filter(run => nameOf(run.id).toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi")) || run.id.includes(query)).slice(0, 24).map(run =>
       <label key={run.id}>
         <input type="checkbox" disabled={busy || (!selected.includes(run.id) && selected.length >= 4)} checked={selected.includes(run.id)} onChange={event => {
           setResult(null);
           setSelected(event.target.checked ? [...selected, run.id] : selected.filter(id => id !== run.id));
         }} />
         {nameOf(run.id)} · {new Date(run.created_at).toLocaleString("vi-VN")}
         <small>Giá {run.scenario.shock_pct}% · giảm thanh khoản {run.scenario.liquidity_haircut_pct}%</small>
       </label>)}</div>
     <button className="primary" disabled={busy || selected.length < 2} onClick={() => void perform(() => compare())}>So sánh các lượt đã chọn</button>
   </details>
 </>;
}
