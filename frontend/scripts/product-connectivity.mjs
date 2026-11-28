import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: {width:1366,height:768} });
  await page.goto("http://localhost:3101/");
  await page.getByRole("heading", {name:"Rủi ro lan truyền trong DeFi như thế nào?"}).waitFor();
  const result = await page.evaluate(async () => {
    const call = async(path, body) => {
      const response = await fetch("http://localhost:8101/api/v1"+path, body === undefined ? {} : {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      if(!response.ok)throw new Error(`${path}: ${response.status} ${await response.text()}`);
      return response.json();
    };
    const health = await call("/health");
    const snapshot = await call("/snapshots",{mode:"FIXTURE"});
    const scenario = await call("/scenarios",{snapshot_id:snapshot.id,name:"V42 connectivity synthetic",shock_pct:-20,horizon_steps:4});
    let run=await call("/runs",{scenario_id:scenario.id,mode:"DETERMINISTIC"});
    for(let i=0;i<120 && ["RUNNING","PENDING"].includes(run.status);i++){
      await new Promise(r=>setTimeout(r,250));run=await call(`/runs/${run.id}`);
    }
    const terra=await call("/terra/demo/historical-data");
    const warning=await call("/terra/demo/warnings",{ust_price:"0.99",luna_previous_price:"100",luna_current_price:"90"});
    return {health:health.service,snapshot:snapshot.id,runId:run.id,runStatus:run.status,scenarioId:run.scenario_id,rows:terra.dataset.row_count,warningId:warning.id,warningB3:warning.models.B3.level};
  });
  assert.equal(result.health,"healthy");assert.equal(result.runStatus,"COMPLETE");assert.equal(result.rows,1776);assert.equal(result.warningB3,"WATCH");
  await page.screenshot({path:"C:/Users/Admin/Desktop/DeFiStress-product-v41-QA/v42-connectivity-home.png"});
  await writeFile("C:/Users/Admin/Desktop/DeFiStress-product-v41-QA/connectivity.json",JSON.stringify({status:"PREVIEW_API_CONNECTIVITY_VERIFIED",frontend:"http://localhost:3101",backend:"http://localhost:8101",...result},null,2));
  console.log(result);
} finally {await browser.close();}
