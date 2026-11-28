import {it,expect} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {SyntheticWarningDemo} from "../app/components/terra/DemoControls";
it("does not expose an enabled warning submit button before hydration",()=>{
 const html=renderToStaticMarkup(<SyntheticWarningDemo/>);
 expect(html).toMatch(/<button[^>]*disabled[^>]*>Chạy B0–B3<\/button>/);
 expect(html).not.toContain("50/100");
});
