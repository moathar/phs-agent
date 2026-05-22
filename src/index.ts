import { routeAgentRequest } from "agents";
import { VetAssistant } from "./vet-assistant";
import { ChatSummaryAgent } from "./chat-summary";

export { VetAssistant, ChatSummaryAgent };

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const agentResponse = await routeAgentRequest(request, env);
    if (agentResponse) return agentResponse;

    return new Response("Not found", { status: 404 });
  },
};
