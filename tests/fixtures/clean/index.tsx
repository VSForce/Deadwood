import React from "react";
import { View } from "./view.js";
import type { Props } from "./view.js";
import "./register.js";
const props: Props = { text: "ok" };
export const app = <View {...props} />;
export { View as PublicView };
export * from "./library.js";
