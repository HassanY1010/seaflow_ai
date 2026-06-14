import { Injectable, Logger } from '@nestjs/common';
import { ChatOpenAI } from '@langchain/openai';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';

export type SupportedProvider = 'openai' | 'gemini';

@Injectable()
export class AiProviderService {
  private readonly logger = new Logger(AiProviderService.name);

  getActiveConfig(): { provider: SupportedProvider; model: string; isConfigured: boolean } {
    const provider = (process.env.AI_PROVIDER === 'gemini' ? 'gemini' : 'openai') as SupportedProvider;
    const defaultModel = provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini';
    const model = process.env.AI_MODEL || defaultModel;

    const isConfigured =
      provider === 'openai'
        ? Boolean(process.env.OPENAI_API_KEY?.trim())
        : Boolean(process.env.GEMINI_API_KEY?.trim());

    return { provider, model, isConfigured };
  }

  createChatModel(overrideProvider?: SupportedProvider, overrideModel?: string): BaseChatModel | null {
    const active = this.getActiveConfig();
    const provider = overrideProvider || active.provider;
    const model = overrideModel || active.model;

    if (provider === 'openai') {
      if (!process.env.OPENAI_API_KEY?.trim()) {
        this.logger.warn('OPENAI_API_KEY missing; AI provider running in Demo Mode.');
        return null;
      }
      return new ChatOpenAI({
        apiKey: process.env.OPENAI_API_KEY,
        model,
        temperature: 0.2,
        timeout: 30000,
        maxRetries: 2,
      }) as unknown as BaseChatModel;
    }

    if (!process.env.GEMINI_API_KEY?.trim()) {
      this.logger.warn('GEMINI_API_KEY missing; AI provider running in Demo Mode.');
      return null;
    }

    return new ChatGoogleGenerativeAI({
      apiKey: process.env.GEMINI_API_KEY,
      model,
      temperature: 0.2,
      maxRetries: 2,
    });
  }
}
