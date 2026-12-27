import { hydrateRoot } from "react-dom/client";
import Teacher from "./app/teacher";
import "./app/globals.css";
import "./app/dialogs.css";
import "./app/admin.css";
const data=JSON.parse(document.getElementById("initial")!.textContent!);
hydrateRoot(document.getElementById("app")!, <Teacher signedIn={data.signedIn} showFiling={data.showFiling}/>);
window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
