// Krátká haptická odezva (např. po podržení záznamu).
//
// Android/Chrome: Vibration API (navigator.vibrate).
// iPhone/Safari: Vibration API nepodporuje. Od iOS 18 ale Safari dává haptickou
// odezvu při přepnutí přepínače <input type="checkbox" switch>, takže ho skrytě
// „cvakneme“. Na starších iOS se nic nestane (bez chyby).

let label: HTMLLabelElement | null = null

function iosSwitch() {
  if (!label) {
    label = document.createElement('label')
    label.setAttribute('aria-hidden', 'true')
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.tabIndex = -1
    label.appendChild(input)
    document.body.appendChild(label)
  }
  label.click()
}

export function haptic() {
  try {
    if (typeof navigator.vibrate === 'function' && navigator.vibrate(15)) return
    iosSwitch()
  } catch {
    // haptika je jen bonus – nikdy nesmí shodit aplikaci
  }
}
