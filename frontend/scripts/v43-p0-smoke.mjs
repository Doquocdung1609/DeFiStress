import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome'});
try {
 const p=await b.newPage({viewport:{width:1366,height:768}});
 await p.request.post('http://localhost:8103/api/v1/snapshots/import-mainnet-artifact');
 await p.goto('http://localhost:3103/positions');
 for(const [id,amount] of [['e8b376f72d49','0,09 USD'],['dedd0d098e47','0,02 USD'],['a586240b4488','0,02 USD']]){
  await p.getByRole('row').filter({hasText:'borrower-'+id}).getByText(amount,{exact:true}).waitFor();
 }
 await p.goto('http://localhost:3103/guided-demo');
 await p.getByRole('link',{name:'Bắt đầu hướng dẫn',exact:true}).click();
 await p.getByRole('navigation',{name:'Tiến trình demo'}).getByRole('link',{name:'Tiếp tục'}).click();
 await p.getByRole('button',{name:'Chạy kịch bản hai vòng trên snapshot chuẩn'}).click();
 await p.waitForURL('**/results/**');
 const run=p.url().split('/').at(-1);
 await p.getByText('Nợ thanh lý bổ sung:',{exact:false}).waitFor();
 const response=await p.request.get('http://localhost:8103/api/v1/runs/'+run);
 const result=await response.json();
 assert.equal(result.result.metrics.cascade_depth,2);
 assert.equal(result.result.metrics.total_liquidated_debt_usdc,38434.7734755);
 await p.screenshot({path:'C:/Users/Admin/Desktop/DeFiStress-product-v41-QA/v43-cascade-1366.png'});
 await p.getByRole('link',{name:'Phát lại mạng lưới',exact:true}).click();
 await p.getByRole('button',{name:'Bước sau',exact:true}).click();
 await p.getByRole('button',{name:'Bước sau',exact:true}).click();
 assert.ok((await p.locator('.pathNarrative').innerText()).includes('Vòng 2'));
 await p.setViewportSize({width:1920,height:1080});
 await p.screenshot({path:'C:/Users/Admin/Desktop/DeFiStress-product-v41-QA/v43-graph-1920.png'});
 console.log('V4.3 browser PASS',run);
}finally{await b.close();}
