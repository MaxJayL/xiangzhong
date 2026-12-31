
const d=document.querySelector('dialog'),pics=[...document.querySelectorAll('.grid img')];let n=0,x=0
function show(i){n=(i+pics.length)%pics.length;let p=pics[n];if(!d.showModal){location.href=p.src;return}d.querySelector('img').src=p.src;d.querySelector('img').alt=p.alt;d.querySelector('span').textContent=(n+1)+' / 9　'+p.alt;if(!d.open)d.showModal();document.body.classList.add('zoom')}
pics.forEach((p,i)=>p.parentNode.onclick=()=>show(i))
d.querySelector('.close').onclick=()=>d.close();d.onclose=()=>document.body.classList.remove('zoom')
document.querySelector('#prev').onclick=()=>show(n-1);document.querySelector('#next').onclick=()=>show(n+1)
d.onkeydown=e=>{if(e.key==='ArrowRight')show(n+1);if(e.key==='ArrowLeft')show(n-1)}
d.ontouchstart=e=>x=e.touches[0].clientX;d.ontouchend=e=>{let dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>52)show(n-Math.sign(dx))}
