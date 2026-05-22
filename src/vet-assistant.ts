import { AIChatAgent  } from "@cloudflare/ai-chat";
import { createWorkersAI } from "workers-ai-provider";
import { streamText, convertToModelMessages } from "ai";
import { callable, type Connection, type ConnectionContext } from "agents";

export class VetAssistant extends AIChatAgent<Env> {
  // Vets connect with ?mode=view → readonly, can't send messages
  shouldConnectionBeReadonly(connection:Connection, ctx:ConnectionContext) {
    const url = new URL(ctx.request.url);
    return url.searchParams.get("mode") === "view";
  }

  async onChatMessage() {
    const workersai = createWorkersAI({ binding: this.env.AI });

    const result = streamText({
      model: workersai("@cf/meta/llama-3.3-70b-instruct"), // or your current model
      system: "You are a veterinary assistant...",
      messages: await convertToModelMessages(this.messages),
    });

    return result.toUIMessageStreamResponse();
  }

   @callable()
  async getChatMessages() {
    return this.messages;
  }
}
