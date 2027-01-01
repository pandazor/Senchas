import { beginJourney, type Order, type Request } from "./passage";
import type { Book } from "./model";
let step: ReturnType<typeof beginJourney> | undefined;
function resume() {
  if (step?.()) setTimeout(resume, 0);
  else step = undefined;
}
self.onmessage = ({
  data,
}: MessageEvent<{ book: Book; request: Request } | Order>) => {
  if (typeof data === "string") {
    if (!step?.(data)) step = undefined;
  } else {
    step = beginJourney(data.book, data.request, (s) => self.postMessage(s));
    resume();
  }
};
