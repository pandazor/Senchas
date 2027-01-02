import { createContext } from "react";
export const NovelSource = createContext<(path: string) => void>(
  () => undefined,
);
