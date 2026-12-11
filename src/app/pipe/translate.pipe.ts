import { Pipe, PipeTransform } from '@angular/core';
import { I18nService } from '../service/i18n.service';

/** {{ 'nav.community' | t }}  or  {{ 'x' | t:{ n: 3 } }}  - impure so it follows language changes live. */
@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  constructor(private i18n: I18nService) {}
  transform(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }
}
