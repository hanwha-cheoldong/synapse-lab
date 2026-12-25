import { randomMascotAvatar } from '../../../src/shared/bot-avatar'
import { mobileBotAvatarSource } from './host-bot-row-facts'
import { NewBotPicture } from './create/MobileNewBotPickers'

/** The new CoBot's picture; shuffling draws another mascot the chosen computer can show. */
export function NewBotShufflePicture(props: {
  name: string
  avatar: string
  disabled: boolean
  takesNewMascots: boolean
  onChange: (next: string) => void
}) {
  const { name, avatar, takesNewMascots } = props
  return (
    <NewBotPicture
      avatar={mobileBotAvatarSource({ name, avatar })}
      disabled={props.disabled}
      onShuffle={() => props.onChange(randomMascotAvatar(avatar, Math.random, takesNewMascots))}
    />
  )
}
