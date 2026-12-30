import { hydrateRoot } from "react-dom/client";
import Home from "./app/home";
import "./app/globals.css";
import "./app/dialogs.css";
import "./app/watercolor.css";
import "./app/months.css";
const data=JSON.parse(document.getElementById("initial")!.textContent!);
hydrateRoot(document.getElementById("app")!, <Home initial={data} initialSubject={data.initialSubject}/>);
