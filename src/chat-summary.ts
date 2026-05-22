import { Agent, callable, getAgentByName } from "agents";
import { createWorkersAI } from "workers-ai-provider";
import { generateText, convertToModelMessages } from "ai";

export class ChatSummaryAgent extends Agent<Env> {
  @callable()
  async summariseChat(threadId: string) {
    const workersai = createWorkersAI({ binding: this.env.AI });

    const vetAgent = await getAgentByName(
      this.env.VetAssistant as any,
      threadId
    );
    const messages = await (vetAgent as any).getChatMessages();

    const result = await generateText({
      model: workersai("@cf/qwen/qwen3-30b-a3b-fp8"),
      system: `Summarise this veterinary chat and return a JSON object with these fields:
- petConcern: brief description of the issue
- severity: low/medium/high
- recommendation: suggested next steps
- summary: concise chat summary`,
      messages: await convertToModelMessages(messages),
    });

    return result.text;
  }
}
