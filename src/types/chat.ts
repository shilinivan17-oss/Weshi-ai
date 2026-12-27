export type AssistantMode = 'general' | 'study' | 'work' | 'motivation';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  error?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  mode: AssistantMode;
  messages: ChatMessage[];
  interactionId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ModePrompt {
  title: string;
  prompt: string;
  category: string;
}

export interface ModeConfig {
  id: AssistantMode;
  label: string;
  headline: string;
  subtitle: string;
  placeholder: string;
  prompts: ModePrompt[];
}

export const MODE_ORDER: AssistantMode[] = ['general', 'study', 'work', 'motivation'];

export const MODE_CONFIGS: Record<AssistantMode, ModeConfig> = {
  general: {
    id: 'general',
    label: 'Все темы',
    headline: 'Чем помочь сегодня?',
    subtitle:
      'Задайте вопрос об учебе, разберите рабочую задачу или попросите поддержку, когда не хватает сил двигаться дальше.',
    placeholder: 'Спросите про учебу, работу или попросите мотивацию...',
    prompts: [
      {
        category: 'Учеба',
        title: 'План подготовки к экзамену',
        prompt: 'Помоги составить спокойный и реалистичный план подготовки к сложному экзамену за 5 дней.',
      },
      {
        category: 'Работа',
        title: 'Победить прокрастинацию',
        prompt: 'Я откладываю важную рабочую задачу уже третий день. Как разбить её на простые шаги и наконец начать?',
      },
      {
        category: 'Мотивация',
        title: 'Поддержка, когда нет сил',
        prompt: 'У меня совсем упала мотивация и кажется, что я ничего не успеваю. Поддержи меня и помоги сделать первый шаг.',
      },
      {
        category: 'Фокус',
        title: 'Меньше отвлечений за день',
        prompt: 'Подскажи 5 простых привычек, которые помогут дольше держать концентрацию на учебе или работе без переутомления.',
      },
    ],
  },
  study: {
    id: 'study',
    label: 'Учеба',
    headline: 'Учитесь яснее и спокойнее',
    subtitle:
      'Помогу разобраться в сложной теме, запомнить материал надолго и выстроить удобный ритм без ночных авралов.',
    placeholder: 'Какую тему разобрать или какой план учебы составить?',
    prompts: [
      {
        category: 'Память',
        title: 'Как запоминать без зубрежки',
        prompt: 'Объясни, как применять активное вспоминание и интервальные повторения для конспектов.',
      },
      {
        category: 'Конспект',
        title: 'Структура хорошей шпаргалки',
        prompt: 'Как правильно переработать большую главу учебника в короткий и понятный конспект?',
      },
      {
        category: 'Экзамен',
        title: 'Если до сдачи мало времени',
        prompt: 'Осталось всего два дня до зачета, а объем большой. Как распределить силы и успеть главное?',
      },
      {
        category: 'Концентрация',
        title: 'Ритм занятий и отдыха',
        prompt: 'Подбери схему перерывов для долгой умственной работы, чтобы голова оставалась свежей.',
      },
    ],
  },
  work: {
    id: 'work',
    label: 'Работа',
    headline: 'Порядок в задачах и фокусе',
    subtitle:
      'Разберу завал, помогу выбрать приоритеты, подготовиться к важному разговору или наладить рабочий график.',
    placeholder: 'Опишите рабочую задачу, проект или вопрос...',
    prompts: [
      {
        category: 'Приоритеты',
        title: 'Выбрать главное на день',
        prompt: 'У меня 12 задач в списке и всё кажется срочным. Помоги выделить 3 главные на сегодня.',
      },
      {
        category: 'Общение',
        title: 'Письмо коллеге или клиенту',
        prompt: 'Помоги вежливо и уверенно написать сообщение о переносе дедлайна, чтобы сохранить доверие.',
      },
      {
        category: 'Баланс',
        title: 'Успевать и не выгорать',
        prompt: 'Как выстроить конец рабочего дня, чтобы задачи не крутились в голове весь вечер?',
      },
      {
        category: 'Рост',
        title: 'Подготовка к собеседованию',
        prompt: 'Дай короткий чек-лист, как уверенно рассказать о своих достижениях на собеседовании.',
      },
    ],
  },
  motivation: {
    id: 'motivation',
    label: 'Мотивация',
    headline: 'Небольшой шаг уже движение',
    subtitle:
      'Поделюсь честной поддержкой без громких лозунгов — помогу выдохнуть, вернуть веру в себя и мягко начать.',
    placeholder: 'Расскажите, что сейчас дается тяжело или что вас тревожит...',
    prompts: [
      {
        category: 'Опора',
        title: 'Начать с самого малого',
        prompt: 'Мне тяжело даже открыть ноутбук. Дай короткую поддержку и предложи одно действие на 5 минут.',
      },
      {
        category: 'Уверенность',
        title: 'Сомнения в своих силах',
        prompt: 'Кажется, что другие справляются гораздо лучше меня. Помоги посмотреть на ситуацию спокойнее.',
      },
      {
        category: 'Усталость',
        title: 'Как восстановиться после рывка',
        prompt: 'После напряженной недели нет энергии вообще. Как отдохнуть так, чтобы действительно стало легче?',
      },
      {
        category: 'Настрой',
        title: 'Короткое напутствие перед делом',
        prompt: 'Напиши сильные, но спокойные слова поддержки перед важным экзаменом или выступлением.',
      },
    ],
  },
};

export function createConversationTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Новый диалог';
  return clean.length > 44 ? `${clean.slice(0, 44).trim()}…` : clean;
}

export function formatShortTime(timestamp: number): string {
  return new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function formatRelativeDate(timestamp: number): string {
  const now = new Date();
  const target = new Date(timestamp);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
  ).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Сегодня';
  if (diffDays === 1) return 'Вчера';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
  }).format(target);
}
