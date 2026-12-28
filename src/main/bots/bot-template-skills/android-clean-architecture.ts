import { ECC_LICENSE_FILES } from './ecc-license'
import { androidSkillNotices } from './android-skill-notices'

export const SKILL = `---
name: android-clean-architecture
description: Clean Architecture patterns for Android — module structure, dependency inversion, pure-Kotlin domain, UseCases, Repositories, Mappers, and Hilt DI.
---

# Android Clean Architecture

## Module Structure & Dependency Rules

\`\`\`text
project/
├── app/            # Android entry point, DI wiring, Application class
├── core/           # Shared primitives, dispatchers, base error types
├── domain/         # Pure Kotlin: UseCases, domain models, repository interfaces
├── data/           # Repository impls, DataSources, Room/SQLDelight, Ktor/Retrofit
├── presentation/   # Screens, ViewModels, UI state/events, navigation
├── design-system/  # Reusable Compose components, theme, typography
└── feature/        # Optional feature modules for larger apps
\`\`\`

\`\`\`text
app -> presentation, domain, data, core
presentation -> domain, design-system, core
data -> domain, core
domain -> core (or no dependencies)
core -> (nothing)
\`\`\`

**Critical**: \`domain\` must NEVER import Android framework classes (\`Context\`, \`Bundle\`, \`Uri\`), Room, Ktor, Retrofit, or Compose. Keep it pure Kotlin.

## Domain Layer

- **UseCase Pattern**: One business operation per UseCase with \`operator fun invoke\`:
  \`\`\`kotlin
  class GetItemsByCategoryUseCase(
      private val repository: ItemRepository
  ) {
      suspend operator fun invoke(category: String): Result<List<Item>> =
          repository.getItemsByCategory(category)
  }

  class ObserveUserProgressUseCase(
      private val repository: UserRepository
  ) {
      operator fun invoke(userId: String): Flow<UserProgress> =
          repository.observeProgress(userId)
  }
  \`\`\`
- **Domain Models**: Plain immutable Kotlin \`data class\` / \`enum class\` without DB or network annotations.
- **Repository Interfaces**: Declared in \`domain\`, implemented in \`data\`.

## Data Layer, Offline-First & Networking

- Coordinate local (Room/SQLDelight) and remote (Ktor/Retrofit) data sources inside \`RepositoryImpl\`.
- **Single Source of Truth (SSOT):** For offline-first screens, expose local DB \`Flow\`s as the UI source of truth and trigger remote refresh into the local store so UI updates reactively without duplicating cache state.
- **Mappers:** Keep mappers (\`Entity.toDomain()\`, \`Dto.toEntity()\`) as extension functions in \`data\`; never leak DB entities or network DTOs into \`domain\` or \`presentation\`.
- **Retrofit / OkHttp hardening:**
  - Configure \`Json { ignoreUnknownKeys = true; coerceInputValues = true }\` (or project serializer) and explicit connect/read/write timeouts in a singleton \`NetworkModule\`.
  - Use an OkHttp \`Interceptor\` for common headers and an \`Authenticator\` (with synchronized/mutex token refresh and retry cap) to handle concurrent \`401 Unauthorized\` responses without infinite refresh loops.
  - Never enable \`HttpLoggingInterceptor.Level.BODY\` in release builds or log tokens/PII.
  - Catch \`HttpException\`, \`IOException\`, and serialization errors inside \`RepositoryImpl\` and map them to typed domain errors (\`Result\` or sealed error hierarchy), always rethrowing \`CancellationException\`.

## Dependency Injection (Hilt)

- Prefer constructor injection everywhere.
- Use \`@HiltViewModel\` + \`@Inject constructor(...)\` for ViewModels, and \`@Module\` / \`@InstallIn(SingletonComponent::class)\` with \`@Binds\` for repository interfaces and \`@Provides\` for Room/OkHttp/Retrofit instances.
`

export const SKILL_FILES = {
  ...ECC_LICENSE_FILES,
  ...androidSkillNotices('android-clean-architecture')
}
