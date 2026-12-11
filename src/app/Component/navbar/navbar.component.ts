import { Component, NgZone, OnInit } from '@angular/core';
declare var google:any;
import { CustomerService } from '../../service/customer.service';
import { Customer } from '../../model/customer.model';
import { Router } from '@angular/router';
import { I18nService } from '../../service/i18n.service';
import { ThemeService } from '../../service/theme.service';
import { NotificationService } from '../../service/notification.service';
import { PreferencesService } from '../../service/preferences.service';
import { SessionService } from '../../service/session.service';
@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css'
})
export class NavbarComponent implements OnInit{
constructor(private router:Router,private customerservice:CustomerService,
  public i18n:I18nService,public theme:ThemeService,public notifications:NotificationService,
  private prefs:PreferencesService,private zone:NgZone,public session:SessionService){}
isModerator:boolean=false
changeLang(code:string){ this.i18n.set(code) }
isloggedIn:boolean=false
ngOnInit(): void {
  if(sessionStorage.getItem("Loggedinuser")){
    this.isloggedIn=true
    this.isModerator=this.checkModerator(JSON.parse(sessionStorage.getItem("Loggedinuser") as string))
  }else{
    this.isloggedIn=false
  }


  google.accounts.id.initialize({
    client_id:"129421237209-jricn8ed4fgld4glk6k716deq5ebsmpb.apps.googleusercontent.com",
    callback:(response:any)=>{this.handlelogin(response);

    }
  })
}
ngAfterViewInit():void{
  this.rendergooglebutton();
}
private rendergooglebutton():void{
  const googlebtn=document.getElementById('google-btn');
  if(googlebtn){
    google.accounts.id.renderButton(googlebtn,{
      theme:'outline',
      size:'medium',
      shape:'pill',
      width:150,
    })
  }
}

private decodetoken(token:String){
  return JSON.parse(atob(token.split(".")[1]))
}
handlelogin(response:any){
  const payload=this.decodetoken(response.credential)
  // console.log(payload)
  this.customerservice.addcustomermongo(payload).subscribe({
    next:(response)=>{
      console.log('POST success',response);
      sessionStorage.setItem("Loggedinuser",JSON.stringify(response))
      this.zone.run(()=>{
        this.isloggedIn=true
        this.isModerator=this.checkModerator(response)
        this.prefs.onLogin((response as any).preferences)
        this.notifications.connect()
      })
    },
    error:(error)=>{
      console.error('Posr request failed',error)
    }
  })
}
checkModerator(u:any):boolean{ return !!u && (u.role==='moderator' || u.role==='admin') }
handlelogout(){
  this.notifications.disconnect();
  google.accounts.id.disableAutoSelect();
  sessionStorage.removeItem('Loggedinuser');
  window.location.reload()
}
navigate(route:string){
  this.router.navigate([route])
}
}
