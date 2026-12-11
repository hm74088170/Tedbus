import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LandingPageComponent } from './Component/landing-page/landing-page.component';
import { SelectbusPageComponent } from './Component/selectbus-page/selectbus-page.component';
import { PaymentPageComponent } from './Component/payment-page/payment-page.component';
import { ProfilePageComponent } from './Component/profile-page/profile-page.component';
import { NotificationsPageComponent } from './Component/notifications/notifications-page.component';
import { CommunityPageComponent } from './Component/community/community-page/community-page.component';
import { PostDetailComponent } from './Component/community/post-detail/post-detail.component';
import { ModerationComponent } from './Component/community/moderation/moderation.component';
import { PlannerPageComponent } from './Component/planner/planner-page.component';
const routes: Routes = [
  {path: '',component:LandingPageComponent},
  {path: 'select-bus',component:SelectbusPageComponent},
  {path:'payment',component:PaymentPageComponent},
  {path:'profile',component:ProfilePageComponent},
  {path:'notifications',component:NotificationsPageComponent},
  {path:'community',component:CommunityPageComponent},
  {path:'community/post/:id',component:PostDetailComponent},
  {path:'moderation',component:ModerationComponent},
  {path:'route-planner',component:PlannerPageComponent}
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
