/* Streak celebration shown after the first check-in of the day. vm = { n (streak), habitsDone } */
import { svg, I } from './components.js';

export function CelebrateView(vm) {
  const colors = ['var(--pri)', 'var(--peach)', 'var(--terra)', 'var(--plum)', 'var(--peach2)'];
  let conf = '';
  for (let i = 0; i < 36; i++) conf += '<i class="confetti" aria-hidden="true" style="left:' + ((i * 29) % 100) + '%;background:' + colors[i % 5] + ';animation-duration:' + (1.8 + (i % 7) * 0.25) + 's;animation-delay:' + ((i % 9) * 0.08) + 's;transform:rotate(' + (i * 37) + 'deg)"></i>';
  return '<div class="celebrate" role="dialog" aria-modal="true" aria-labelledby="cel-title">' + conf +
    '<div class="bignum" aria-hidden="true">' + vm.n + '</div><h2 id="cel-title">' + vm.n + '-day streak!</h2>' +
    '<p class="sub" style="max-width:290px">' + (vm.n === 1 ? 'Nice start! Check in tomorrow to keep it going.' : 'Each check-in makes your predictions a little smarter.') + '</p>' +
    '<button class="btn btn-primary btn-block" id="cel-continue" data-act="celDone">Continue</button>' +
    (vm.habitsDone ? '' : '<button class="habit-card" data-act="celHabits"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-size:16px">Complete your daily habits survey for yesterday?</b><span class="small muted">Food, medications, sleep and exercise. Optional, and it doesn\'t affect your streak.</span></span>' + svg(I.right, 20, 'var(--plum)', 2) + '</button>') + '</div>';
}
