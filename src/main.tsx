import { render } from "preact";
import { registerSW } from "virtual:pwa-register";
import { App } from "./app";
import "./fonts.css";
import "./styles.css";

registerSW({ immediate: true });
const root = document.querySelector("#app");
if (root) render(<App />, root);
