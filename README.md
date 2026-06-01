# Clean DDD - Forum API

## Descrição

Este projeto é uma aplicação de fórum desenvolvida com **Domain-Driven Design (DDD)** e **Clean Architecture**. O objetivo é demonstrar a implementação de um sistema de perguntas e respostas com funcionalidades de comentários, seguindo boas práticas de modelagem de domínio, separação de responsabilidades e testabilidade.

### Propósito

O fórum permite que usuários (alunos e instrutores) criem perguntas, respondam perguntas, comentem em perguntas e respostas, e gerenciem esses conteúdos. O código é estruturado de forma que as regras de negócio fiquem isoladas de infraestrutura, frameworks e bancos de dados, permitindo fácil manutenção e evolução.

## Tecnologias

| Tecnologia | Versão | Propósito |
|---|---|---|
| **TypeScript** | ^6.0 | Linguagem principal com tipagem estática |
| **Vitest** | ^4.1 | Framework de testes unitários |
| **dayjs** | ^1.11 | Manipulação de datas |
| **@faker-js/faker** | ^10.4 | Geração de dados falsos para testes |
| **ESLint** (Rocketseat config) | ^8.57 | Linting e padronização de código |
| **vite-tsconfig-paths** | ^6.1 | Resolução de aliases `@/` nos testes |

## Arquiteturas e Boas Práticas

### Domain-Driven Design (DDD)

- **Entidades:** `Question`, `Answer`, `Student`, `Instructor`, `QuestionComment`, `AnswerComment`, `QuestionAttachment`, `AnswerAttachment` — cada uma com suas propriedades e comportamentos de negócio
- **Value Objects:** `Slug` (normalização de títulos para URL), `UniqueEntityID` (ID tipado)
- **Aggregate Root:** `Question`, `Answer` e `Notification` estendem `AggregateRoot<Props>`, sendo raízes de agregados que encapsulam suas listas de anexos e eventos de domínio
- **Domain Events:** Eventos de domínio (`AnswerCreatedEvent`, `QuestionBestAnswerChosenEvent`) são gerados pelos aggregate roots e disparados via `DomainEvents` — um publish/subscribe síncrono que conecta domínios de forma desacoplada
- **Event Handlers:** `OnAnswerCreated` e `OnQuestionBestAnswerChosen` registram-se como subscribers para reagir a eventos e acionar use cases de outros domínios (ex: notificação)
- **Repositories:** Interfaces no domínio que definem contratos de persistência, independentes de implementação concreta (banco, memória, etc.)
- **Use Cases:** Casos de uso da aplicação que orquestram as regras de negócio
- **Watched List:** Padrão que rastreia itens adicionados e removidos de uma lista, usado para gerenciar anexos de perguntas e respostas

### Domain Events (Publish/Subscribe)

O sistema utiliza **Domain Events** para comunicação desacoplada entre subdomínios. Quando uma ação relevante ocorre em um aggregate root (`Question`, `Answer`), um evento de domínio é registrado e posteriormente dispatchado para os subscribers registrados.

**Fluxo:**
1. O aggregate root chama `addDomainEvent(event)` no momento da mutação (ex: `Answer.create()` dispara `AnswerCreatedEvent`)
2. `AggregateRoot` registra o evento e marca o aggregate para dispatch via `DomainEvents.markAggregateForDispatch()`
3. O repositório (ex: `InMemoryAnswersRepository.create()`) chama `DomainEvents.dispatchEventsForAggregate()` após persistir
4. `DomainEvents` localiza os handlers registrados para a classe do evento e os executa
5. Handlers como `OnAnswerCreated` executam use cases de outros domínios (ex: `SendNotificationUseCase`)

**Eventos implementados:**

| Evento | Disparado por | Handler | Ação |
|---|---|---|---|
| `AnswerCreatedEvent` | `Answer.create()` | `OnAnswerCreated` | Notifica o autor da pergunta sobre nova resposta |
| `QuestionBestAnswerChosenEvent` | `Question.bestAnswerId` (setter) | `OnQuestionBestAnswerChosen` | Notifica o autor da resposta que ela foi escolhida |

### Clean Architecture

```
src/
  core/          -- Código compartilhado (entidade base, ID, Either, Domain Events, tipos)
  domain/
    forum/
      enterprise/ -- Domínio do fórum (entidades, value objects, eventos de domínio)
      application/ -- Aplicação do fórum (use cases, interfaces de repositório)
    notification/
      enterprise/ -- Domínio de notificação (entidade Notification)
      application/ -- Aplicação de notificação (use cases, subscribers/event handlers)
test/            -- Implementações concretas em memória, factories e utils (waitFor)
```

### Boas Práticas

- **Either Monad para tratamento de erros:** Uso do tipo `Either<L, R>` com `left()` (erro) e `right()` (sucesso) em vez de `throw`, permitindo tipagem explícita dos erros e tratamento sem exceções
- **Use Case Error Interface:** Interface `UseCaseError` padroniza erros de domínio; classes `ResouceNotFoundError` e `NotAllowedError` implementam-na para erros semânticos
- **Herança com Generics:** Classe abstrata `Comment<Props extends CommentProps>` evita duplicação entre `QuestionComment` e `AnswerComment`
- **Imutabilidade parcial:** Propriedades expostas via getters; setters apenas quando o negócio permite, com registro automático de `updatedAt` via `touch()`
- **Factory Method:** Métodos `create()` estáticos encapsulam a construção com valores padrão (`createdAt`, `slug`, `attachments`, etc.)
- **Inversão de Dependência:** Use cases dependem de interfaces de repositório, não de implementações concretas
- **Testabilidade:** Repositórios in-memory permitem testes unitários rápidos sem infraestrutura externa
- **Type Utils:** Tipo `Optional<T, K>` permite omissão seletiva de campos na criação
- **Pagination:** Interface `PaginationParams` padroniza a paginação com `page` (20 itens por página)
- **Propriedades derivadas:** `Question.isNew` (dayjs para verificar criação recente), `Answer.excerpt` (resumo do conteúdo)
- **Watched List Pattern:** `WatchedList<T>` rastreia itens novos e removidos, permitindo persistência seletiva de mudanças em listas de anexos
- **Aggregate Root:** `Question` e `Answer` são raízes de agregado (`AggregateRoot`) que encapsulam suas listas de anexos via `QuestionAttachmentList` e `AnswerAttachmentList`
- **Cascade delete:** Ao deletar uma pergunta ou resposta, os anexos associados são automaticamente removidos através dos repositórios de attachments

## Estrutura do Projeto

```
src/
  core/
    either.ts                            # Either<L, R> (Left/Right) para erro sem throw
    either.spec.ts                       # Testes do Either
    entities/
      entity.ts                          # Classe base Entity<Props>
      aggregate-root.ts                  # AggregateRoot com suporte a Domain Events
      watched-list.ts                    # WatchedList<T> para rastrear itens adicionados/removidos
      watched-list.spec.ts               # Testes do WatchedList
      unique-entity-id.ts                # ID tipado com UUID
    errors/
      use-case-error.ts                  # Interface UseCaseError
    events/
      domain-event.ts                    # Interface DomainEvent
      domain-events.ts                   # Publish/Subscribe de eventos de domínio
      event-handler.ts                   # Interface EventHandler
    repositories/
      pagination-params.ts               # Interface de paginação
    types/
      optional.ts                        # Utility type Optional<T, K>
  domain/
    forum/
      enterprise/
        entities/
          value-objects/
            slug.ts                      # Slug (value object)
            slug.spec.ts                 # Teste do Slug
          comment.ts                     # Classe abstrata Comment (base)
          question-comment.ts            # Comentário de pergunta
          answer-comment.ts              # Comentário de resposta
          question-attachment.ts         # Anexo de pergunta (value object)
          question-attachment-list.ts     # WatchedList de anexos de pergunta
          answer-attachment.ts           # Anexo de resposta (value object)
          answer-attachment-list.ts       # WatchedList de anexos de resposta
          question.ts                    # Pergunta (AggregateRoot)
          answer.ts                      # Resposta (AggregateRoot)
          student.ts                     # Aluno
          instructor.ts                  # Instrutor
        events/
          answer-created-event.ts        # Evento: resposta criada
          question-best-answer-chosen-event.ts # Evento: melhor resposta escolhida
      application/
        repositories/
          questions-repository.ts        # Interface do repositório de perguntas
          answers-repository.ts          # Interface do repositório de respostas
          question-comment-repository.ts # Interface do repositório de comentários de pergunta
          answer-comment-repository.ts   # Interface do repositório de comentários de resposta
          question-attachments-repository.ts # Interface do repositório de anexos de pergunta
          answer-attachments-repository.ts   # Interface do repositório de anexos de resposta
        use-cases/
          errors/
            resource-not-found-error.ts  # Erro de recurso não encontrado
            not-allowed-error.ts         # Erro de ação não permitida
          create-question.ts             # Criar pergunta
          get-question-by-slug.ts        # Buscar pergunta por slug
          fetch-recent-questions.ts      # Listar perguntas recentes
          edit-question.ts               # Editar pergunta
          delete-question.ts             # Deletar pergunta
          answer-question.ts             # Responder pergunta
          edit-answer.ts                 # Editar resposta
          delete-answer.ts               # Deletar resposta
          choose-question-best-answer.ts # Escolher melhor resposta
          fetch-question-answer.ts       # Listar respostas de uma pergunta
          comment-on-question.ts         # Comentar em pergunta
          comment-on-answer.ts           # Comentar em resposta
          delete-question-comment.ts     # Deletar comentário de pergunta
          delete-answer-comment.ts       # Deletar comentário de resposta
          fetch-question-comments.ts     # Listar comentários de pergunta
          fetch-answer-comments.ts       # Listar comentários de resposta
    notification/
      enterprise/
        entities/
          notification.ts                # Notificação (Entity)
      application/
        repositories/
          notifications-repository.ts    # Interface do repositório de notificações
        use-cases/
          send-notification.ts           # Enviar notificação
          send-notification.spec.ts      # Teste do SendNotification
          read-notification.ts           # Marcar notificação como lida
          read-notification.spec.ts      # Teste do ReadNotification
        subscribers/
          on-answer-created.ts           # Handler: notifica autor ao criar resposta
          on-answer-created.spec.ts      # Teste do OnAnswerCreated
          on-question-best-answer-chosen.ts # Handler: notifica autor da resposta escolhida
          on-question-best-answer-chosen.spec.ts # Teste do OnQuestionBestAnswerChosen
test/
  factories/
    make-question.ts                     # Factory de Question para testes
    make-answer.ts                       # Factory de Answer para testes
    make-question-comment.ts             # Factory de QuestionComment para testes
    make-answer-comment.ts               # Factory de AnswerComment para testes
    make-question-attachments.ts         # Factory de QuestionAttachment para testes
    make-answer-attachments.ts           # Factory de AnswerAttachment para testes
    make-notification.ts                 # Factory de Notification para testes
  repositories/
    in-memory-questions-repository.ts
    in-memory-answers-repository.ts
    in-memory-question-comment-repository.ts
    in-memory-answer-comment-repository.ts
    in-memory-question-attachments-repository.ts
    in-memory-answer-attachments-repository.ts
    in-memory-notifications-repository.ts
  utils/
    wait-for.ts                          # Utility para aguardar asserções assíncronas em testes de eventos
```

## Fluxo de Erros com Either

Todos os use cases retornam `Either<ErrorType, SuccessType>` em vez de lançar exceções. O caller verifica o resultado com `isLeft()` / `isRight()`:

```ts
const result = await sut.execute({ ... })

if (result.isLeft()) {
  // result.value é uma instância de ResouceNotFoundError | NotAllowedError
  return result.value
}

// result.value contém { question, answer, ... }
const { question } = result.value
```

Erros de domínio disponíveis:

| Erro | Classe | Propósito |
|---|---|---|
| `ResouceNotFoundError` | `UseCaseError` | Recurso (pergunta/resposta/comentário) não encontrado |
| `NotAllowedError` | `UseCaseError` | Ação não permitida para o usuário |

### Diagrama de Camadas

```
┌─────────────────────────────────────────────────┐
│                  Use Cases                       │
│  (Casos de uso da aplicação)                    │
│  dependem de interfaces de repositório          │
│  retornam Either<ErrorType, DataType>           │
└──────────────┬──────────────────────────────────┘
               │ depende
┌──────────────▼──────────────────────────────────┐
│           Interfaces de Repository               │
│  (contratos de persistência no domínio)         │
└──────────────┬──────────────────────────────────┘
               │ implementa
┌──────────────▼──────────────────────────────────┐
│      InMemory Repositories (test/)               │
│  (implementações concretas para testes)         │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│              Entities (Domínio)                  │
│  Question, Answer, Comment, Student, Instructor │
│  Value Objects: Slug, UniqueEntityID            │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│              Core (Compartilhado)                │
│  Entity, UniqueEntityID, Either, UseCaseError,  │
│  PaginationParams, Optional                     │
└─────────────────────────────────────────────────┘
```

### Diagrama de Entidades

```
┌──────────────────────────────────────────────┐
│  ┌─────────────────────────────┐             │
│  │       Question (AR)          │            │
│  │  authorId, bestAnswerId     │            │
│  │  title, content, slug       │            │
│  │  attachments: QAList        │            │
│  │  createdAt, updatedAt       │            │
│  │  isNew (derivado)           │            │
│  └─────────┬───────────────────┘            │
│            │ 1                              │
│            │                                │
│            │ N                              │
│  ┌─────────▼───────────────────┐            │
│  │       Answer (AR)            │           │
│  │  authorId, questionId       │           │
│  │  content                     │           │
│  │  attachments: AAList        │           │
│  │  createdAt, updatedAt       │           │
│  │  excerpt (derivado)         │           │
│  └─────────┬───────────────────┘           │
│            │                                │
│            │ N                              │
│  ┌─────────▼───────────┐                   │
│  │   AnswerComment     │                   │
│  │  (extends Comment)  │                   │
│  └─────────────────────┘                   │
│                                             │
│  ┌─────────────────────┐                   │
│  │  QuestionComment    │                   │
│  │  (extends Comment)  │                   │
│  └─────────────────────┘                   │
│                                             │
│  ┌─────────────────────┐                   │
│  │  Comment (abstract) │                  │
│  │  authorId           │                  │
│  │  content            │                  │
│  │  createdAt/updatedAt│                  │
│  └─────────────────────┘                  │
│                                             │
│  ┌─────────────────────┐                   │
│  │  WatchedList<T>     │                   │
│  │  (abstrato)         │                   │
│  └─────────┬───────────┘                   │
│            │ extends                       │
│  ┌─────────▼───────────────────┐           │
│  │  QuestionAttachmentList     │           │
│  │  AnswerAttachmentList       │           │
│  │  (compareItems por ID)     │           │
│  └─────────────────────────────┘           │
└─────────────────────────────────────────────┘
```

## Testes

O projeto utiliza **Vitest** como framework de testes. Todos os testes são unitários e utilizam implementações em memória dos repositórios, eliminando dependências externas.

### Abordagem

- **Repositórios In-Memory:** Cada interface de repositório possui uma implementação em `test/repositories/` que armazena dados em um array (`items`), permitindo testes rápidos e isolados
- **Factories:** Funções factory (`makeQuestion`, `makeAnswer`, `makeQuestionComment`, `makeAnswerComment`) usam `@faker-js/faker` para gerar dados realistas com valores padrão, aceitando `override` parcial
- **SUT (System Under Test):** Cada arquivo de teste cria uma nova instância do use case com os repositórios em memória no `beforeEach`, garantindo isolamento entre cenários
- **Either Pattern nos testes:** Testes de sucesso verificam `result.isRight()` e desestruturam `result.value`; testes de erro verificam `result.isLeft()` e `result.value` com `toBeInstanceOf(ErrorType)`
- **Paginação:** Testes validam both cenários: listagem simples e paginação (22 itens, página 2 deve retornar 2 itens com limite de 20)
- **Autorização:** Testes de deleção/edição validam que apenas o autor pode modificar seu próprio conteúdo
- **Recurso não encontrado:** Testes validam retorno de `ResouceNotFoundError` ao tentar operar em recursos inexistentes
- **Anexos (Attachments):** Testes de criação validam `WatchedList.currentItems` com `toHaveLength` e `toEqual`; testes de edição validam troca de anexos via `WatchedList.update`; testes de deleção validam cascade delete
- **WatchedList Pattern:** Testes unitários do `WatchedList` validam adição, remoção, re-add, re-remove e update com rastreamento de `getNewItems()` e `getRemovedItems()`
- **Domain Events em testes:** Subscribers registram handlers via `DomainEvents.register()` no `beforeEach`; os testes usam `waitFor()` (polling a cada 10ms até 1s) para aguardar a execução assíncrona dos eventos e verificar o efeito colateral (ex: notificação criada no repositório)
- **Notification Use Cases:** Testes de `ReadNotification` validam autorização (apenas o recipient pode ler) e o estado `readAt` após leitura

### Cenários Cobertos

| Use Case | Cenários |
|---|---|
| Create Question | Criação de pergunta com anexos / verificação de `QuestionAttachmentList` |
| Get Question by Slug | Busca por slug / recurso não encontrado |
| Fetch Recent Questions | Listagem paginada |
| Edit Question | Editar pergunta com troca de anexos (`WatchedList.update`) / não permitir edição de outro usuário / recurso não encontrado |
| Delete Question | Deletar pergunta + cascade delete dos anexos / não permitir deleção de outro usuário / recurso não encontrado |
| Answer Question | Responder pergunta com anexos / verificação de `AnswerAttachmentList` |
| Edit Answer | Editar resposta com troca de anexos (`WatchedList.update`) / não permitir edição de outro usuário / recurso não encontrado |
| Delete Answer | Deletar resposta + cascade delete dos anexos / não permitir deleção de outro usuário |
| Choose Best Answer | Escolher melhor resposta / não permitir escolha de outro usuário / recurso não encontrado |
| Fetch Question Answers | Listar respostas paginadas |
| Comment on Question | Comentar em pergunta / recurso não encontrado |
| Comment on Answer | Comentar em resposta / recurso não encontrado |
| Delete Question Comment | Deletar comentário / não permitir deleção de outro usuário / recurso não encontrado |
| Delete Answer Comment | Deletar comentário / não permitir deleção de outro usuário / recurso não encontrado |
| Fetch Question Comments | Listar comentários paginados |
| Fetch Answer Comments | Listar comentários paginados |
| Send Notification | Envio de notificação |
| Read Notification | Marcar notificação como lida / rejeitar leitura de outro usuário |
| On Answer Created | Notificação disparada ao criar resposta (testado com `waitFor`) |
| On Question Best Answer Chosen | Notificação disparada ao escolher melhor resposta (testado com `waitFor`) |
| WatchedList | Criar/adicionar/remover/atualizar itens com rastreamento de new/removed |
| Slug | Criação de slug a partir de texto |
| Either | left/right com isLeft/isRight |

## Comandos

```bash
# Instalar dependências
npm install

# Executar todos os testes
npm test

# Executar testes em modo watch
npm run test:watch

# Executar lint
npm run lint

# Executar lint com correção automática
npm run lint:fix
```
