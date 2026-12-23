import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth/server";
import { withSignupBootstrapLock } from "@/lib/auth/signup-bootstrap-lock";

export const preferredRegion = "syd1";

const handlers = toNextJsHandler(auth);

export const GET = withSignupBootstrapLock(handlers.GET);
export const POST = withSignupBootstrapLock(handlers.POST);
