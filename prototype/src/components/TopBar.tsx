import type { UI } from '../ui';
import { BackIcon } from './icons';

export function TopBar(props:{ui:UI;tone:'night'|'paper'|'ok';onBack?:()=>void;onScale:()=>void}){
  return <div className="report-tools">
    {props.onBack && <button onClick={props.onBack} data-testid="back"><BackIcon className="w-5 h-5"/>{props.ui.t('back')}</button>}
    <button onClick={props.onScale} aria-label={props.ui.t('textSize')}>Aa</button>
  </div>;
}
