import { defineFixture } from '../../../component-fixtures/component-fixture'
import { nativeChatAppearanceStyle } from '../appearance/native-chat-appearance-style'
import { NativeChatQuestionCard } from './NativeChatQuestionCard'

export const recommendedBadges = defineFixture({
  width: 560,
  render: () => (
    <div
      className="native-chat-appearance bg-chat-canvas p-4"
      style={nativeChatAppearanceStyle({})}
    >
      <NativeChatQuestionCard
        prompt={{
          questions: [
            {
              question: '어느 옵션을 선택할까요?',
              multiSelect: false,
              options: [
                { label: '(Recommended) 제목' },
                { label: '제목 (Recommended)' },
                { label: '(추천) 제목' },
                { label: '일반 선택지' }
              ]
            }
          ]
        }}
        onAnswer={() => {}}
        onCancel={() => {}}
      />
    </div>
  )
})
