import { Component, Input, OnInit } from '@angular/core';
import { CommunityService } from '../../../service/community.service';

/** Posts + interactions of a user, shown on the profile page. */
@Component({
  selector: 'app-user-activity',
  templateUrl: './user-activity.component.html'
})
export class UserActivityComponent implements OnInit {
  @Input() userId = '';
  data: any = null;
  constructor(private svc: CommunityService) {}
  ngOnInit(): void { this.svc.activity(this.userId).subscribe((d) => (this.data = d)); }
}
