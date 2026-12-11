import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommunityService, Post } from '../../../service/community.service';

/** Landing page for shared links: /community/post/:id */
@Component({
  selector: 'app-post-detail',
  templateUrl: './post-detail.component.html'
})
export class PostDetailComponent implements OnInit {
  post: Post | null = null;
  notFound = false;
  constructor(private route: ActivatedRoute, private svc: CommunityService, private router: Router) {}
  ngOnInit(): void {
    this.route.paramMap.subscribe((m) => {
      this.post = null; this.notFound = false;
      this.svc.get(m.get('id')!).subscribe({
        next: (p) => (this.post = p),
        error: () => (this.notFound = true)
      });
    });
  }
  gone(): void { this.router.navigate(['/community']); }
}
