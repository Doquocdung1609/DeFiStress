"use client";
import { useState } from "react";
import { money } from "@/lib/api";
import cascadeDemo from "@/lib/cascade-demo.json";
import { scenarioPresets, type ScenarioForm } from "@/lib/scenario";
const names: Record<string,string>={Baseline:"Cơ sở",Moderate:"Bất lợi",Severe:"Khủng hoảng","Low Liquidity":"Thiếu thanh khoản","High Gas":"Chi phí cao","No Arbitrage":"Không arbitrage","Strong Arbitrage":"Arbitrage mạnh","Policy Experiment":"Thử tham số rủi ro"};
type Key=Exclude<keyof ScenarioForm,"name">;
const basic:Array<[Key,string,number,number,number]>=[["shock_pct","Mức giảm giá WETH (%)",0,50,1],["liquidity_haircut_pct","Mức suy giảm thanh khoản (%)",0,95,1],["gas_multiplier","Hệ số chi phí giao dịch (lần)",0.1,20,0.1],["arbitrage_capacity_pct","Khả năng arbitrage giả định (%)",0,100,1]];
const advanced:Array<[Key,string,number,number,number]>=[["liquidator_capital_usdc","Vốn tác nhân thanh lý (USDC)",1,1e8,1],["liquidator_capacity_usdc","Công suất mỗi bước (USDC)",1,1e8,1],["liquidator_delay_steps","Độ trễ thanh lý (bước)",0,100,1],["liquidator_min_profit_usdc","Lợi nhuận tối thiểu (USDC)",0,1e6,1],["arbitrage_delay_steps","Độ trễ arbitrage (bước)",0,100,1],["horizon_steps","Số bước mô phỏng",1,1000,1],["timestep_seconds","Thời lượng mỗi bước (giây)",1,86400,1],["monte_carlo_runs","Số lượt Monte Carlo",1,10000,1],["volatility_pct","Độ biến động (%)",0,100,0.1],["liquidation_threshold_override","Ngưỡng thanh lý (tỷ lệ)",0.01,1,0.001],["liquidation_bonus_override","Hệ số thưởng thanh lý",1,2,0.001],["max_waves","Giới hạn vòng thanh lý",1,100,1],["seed","Seed tái lập",0,2147483647,1]];
export function ScenarioConfiguration({value,onChange,onRun,busy,referencePrice,demoAvailable}:{value:ScenarioForm;onChange:(v:ScenarioForm)=>void;onRun:(mode:"DETERMINISTIC"|"MONTE_CARLO", demo?: boolean)=>Promise<void>;busy:boolean;referencePrice?:number;demoAvailable:boolean}){
 const [error,setError]=useState("");
 const [exactDemo, setExactDemo] = useState(false);
 const usingDemo = exactDemo && demoAvailable;
 const shown = usingDemo ? cascadeDemo.config : value;
 const invalid=[...basic,...advanced].some(([key,,min,max])=>{const n=key==="shock_pct" ? -value[key] : value[key];return !Number.isFinite(n)||n<min||n>max;});
 const field=([key,label,min,max,step]:typeof basic[number],slider=false)=>{
   const raw = shown[key];
   const displayed = key === "shock_pct" && raw != null ? -raw : raw;
   const change=(raw:string)=>{const n=raw==="" ? Number.NaN : Number(raw);onChange({...value,[key]:key==="shock_pct" ? -n : n});};
   const populated = displayed != null && Number.isFinite(displayed);
   return <label className="formField" key={key}><span>{label}</span>{slider&&<input disabled={busy || usingDemo} aria-label={`${label} — thanh trượt`} type="range" min={min} max={max} step={step} value={populated ? displayed : min} onChange={e=>change(e.target.value)}/>}<input disabled={busy || usingDemo} aria-label={label} type="number" min={min} max={max} step={step} value={populated ? displayed : ""} placeholder={usingDemo && !populated ? "Theo snapshot" : undefined} onChange={e=>change(e.target.value)}/></label>;
 };
 const run=async(mode:"DETERMINISTIC"|"MONTE_CARLO")=>{if(invalid && !usingDemo){setError("Kiểm tra các tham số: có trường trống hoặc ngoài phạm vi cho phép.");return;}setError("");await onRun(mode, usingDemo);};
 const choosePreset = (preset: ScenarioForm) => {
   setExactDemo(false);
   setError("");
   onChange({ ...preset });
 };
 const estimatedPrice = referencePrice == null || !Number.isFinite(shown.shock_pct)
   ? null : referencePrice * (1 + shown.shock_pct / 100);
 const remainingLiquidity = 100 - shown.liquidity_haircut_pct;
 return <>
   <div className="scenarioPresets" role="group" aria-label="Kịch bản mô phỏng">
     {["Baseline", "Severe", "Low Liquidity"].map(name => {
       const preset = scenarioPresets[name];
       return <button type="button" key={name} className={!usingDemo && value.name === name ? "selected" : ""}
         aria-pressed={!usingDemo && value.name === name} disabled={busy} onClick={() => choosePreset(preset)}>
         <strong>{names[name]}</strong><span>{preset.shock_pct}% giá WETH</span><small>{preset.liquidity_haircut_pct}% giảm thanh khoản</small>
       </button>;
     })}
     <button type="button" className={usingDemo ? "selected" : ""} aria-pressed={usingDemo} disabled={busy || !demoAvailable} onClick={() => { setExactDemo(true); setError(""); }}>
       <strong>Căng thẳng cực đoan</strong><span>{cascadeDemo.config.shock_pct}% giá WETH</span>
       <small>{demoAvailable ? `${cascadeDemo.config.liquidity_haircut_pct}% giảm thanh khoản` : "Cần snapshot Mainnet chuẩn"}</small>
     </button>
   </div>
   <div className="scenarioLayout">
     <section className="panel">
       <h2>Điều chỉnh cú sốc</h2>
       <div className="formGrid">{basic.map(item => field(item, true))}</div>
       <details>
         <summary>Cấu hình nâng cao · vốn, độ trễ, seed, số bước</summary>
         {usingDemo ? <p>Cấu hình đối chứng được khóa cho lần chạy này. Chọn kịch bản khác để chỉnh tham số.</p> : <div className="presetRow">
           {Object.entries(scenarioPresets).filter(([name]) => !["Baseline", "Severe", "Low Liquidity"].includes(name)).map(([name, preset]) =>
             <button disabled={busy} key={name} onClick={() => choosePreset(preset)}>{names[name]}</button>)}
         </div>}
         <div className="formGrid">{advanced.map(item => field(item))}</div>
       </details>
     </section>
     <section className="panel">
       <h2>Xem trước giả định</h2>
       <p>Giá sau cú sốc được tính từ giá định giá ban đầu.</p>
       <p className="eyebrow">USD/WETH</p>
       <p className="presentationNumber">{money(referencePrice)} → {money(estimatedPrice)}</p>
       {Number.isFinite(remainingLiquidity) && remainingLiquidity >= 0 && remainingLiquidity <= 100 && <>
         <p><strong>Thanh khoản còn lại: {remainingLiquidity.toLocaleString("vi-VN")}%</strong></p>
         <progress className="coverageProgress" max={100} value={remainingLiquidity} aria-label="Thanh khoản còn lại theo giả định" />
       </>}
       {usingDemo && <p className="noticeBanner">Kịch bản cực đoan sử dụng toàn bộ cấu hình đối chứng để minh họa vòng thanh lý bổ sung.</p>}
       <div className="presentationFlow"><span>Cú sốc giá</span> → <span>Đánh giá HF</span> → <span>Xét thanh lý</span></div>
       {error && <p role="alert">{error}</p>}
       <div className="actionRow">
         <button className="primary" disabled={busy || (invalid && !usingDemo)} onClick={() => void run("DETERMINISTIC")}>
           {busy ? "Đang mô phỏng…" : usingDemo ? "Chạy kịch bản hai vòng trên snapshot chuẩn" : "Chạy mô phỏng"}
         </button>
         <button disabled={busy || usingDemo || invalid} onClick={() => void run("MONTE_CARLO")}>Monte Carlo</button>
       </div>
     </section>
   </div>
 </>;
}
