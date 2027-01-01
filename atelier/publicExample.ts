export { passage as sample } from "./showcase";
import icon from "../src-tauri/icons/128x128.png?inline";
export const picture = (src: string) => (src === "cargo" ? icon : src);
