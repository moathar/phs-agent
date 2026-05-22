import { AIChatAgent } from "@cloudflare/ai-chat";
import { createWorkersAI } from "workers-ai-provider";
import { streamText, convertToModelMessages } from "ai";
import { callable, type Connection, type ConnectionContext } from "agents";

export class VetAssistant extends AIChatAgent<Env> {
  // Vets connect with ?mode=view → readonly, can't send messages
  shouldConnectionBeReadonly(connection: Connection, ctx: ConnectionContext) {
    const url = new URL(ctx.request.url);
    return url.searchParams.get("mode") === "view";
  }

  async onChatMessage() {
    const workersai = createWorkersAI({ binding: this.env.AI });

      console.log("onChat message called.")
    const result = streamText({
      model: workersai("@cf/meta/llama-3.1-8b-instruct"), // or your current model
      system: "You are a veterinary assistant...",
      messages: await convertToModelMessages(this.messages),
    });

    return result.toUIMessageStreamResponse();
  }

  @callable()
  async getChatMessages() {
    return this.messages;
  }

  async onRequest(request: Request) {
    if (request.method === "POST") {
      console.log("CF Vet Assistant chat endpoint called.");
      const body = (await request.json()) as {
        messages: any[];
        systemPrompt?: string;
      };
      const workersai = createWorkersAI({ binding: this.env.AI });

      // Save the incoming user message, which also triggers onChatMessage
      await this.saveMessages((messages) => [...messages, ...body.messages]);

      // const result = streamText({
      //   model: workersai("@cf/meta/llama-3.1-8b-instruct"),
      //   system: body.systemPrompt || "You are a veterinary assistant.",
      //   messages: await convertToModelMessages([...this.messages, ...body.messages]),
      // });

      const result = streamText({
        model: workersai("@cf/meta/llama-3.1-8b-instruct"),
        system: body.systemPrompt || "You are a veterinary assistant.",
        messages: await convertToModelMessages(this.messages),
        onFinish: async ({ response }) => {
          // Save the assistant response after streaming completes
          await this.saveMessages((msgs) => [
            ...msgs,
            {
              id: crypto.randomUUID(),
              role: "assistant" as const,
              content: response.messages,
              parts: response.messages.map((m) => ({
                type: "text" as const,
                text: typeof m.content === "string" ? m.content : "",
              })),
            },
          ]);
        },
      });
      return result.toUIMessageStreamResponse();
    }
    if (request.method === "GET") {
      console.log(
        "CF Vet Assistant messages endpoint called, the messages count is",
        this.messages.length,
      );
      return Response.json({
        threadId: this.name,
        messageCount: this.messages.length,
        messages: this.messages,
      });
    }

    if (request.method === "DELETE") {
      this.sql`DELETE FROM cf_ai_chat_agent_messages`
      await this.saveMessages(() => []);
  return Response.json({ cleared: true });
    }

    return new Response("Method not allowed", { status: 405 });
  }
}
