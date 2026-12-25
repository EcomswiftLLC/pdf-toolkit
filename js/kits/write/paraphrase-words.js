// Everyday verbs, adjectives and phrases with another wording per mode. Each line: pattern @checks > mode=first | second; mode=...
//   s simpler, h shorter, f formal, c casual, m smoother.   Checks are explained at guard() below. No DOM in here.
import { compile, DET, BE, HAVE, MODAL, PRON, OBJ, PREP, adjSpot } from './rewrite-core.js';

const ROWS = `
a lot of @u > m=a great deal of | plenty of; c=loads of | plenty of; f=a great deal of
a lot of @pre > m=plenty of | many; c=loads of | plenty of; f=a large number of
{rebuild} @tp > f={reconstruct}; m={reconstruct}
{oppose} @t > s={be} against; f={object} to; c={be} against; m={object} to | {be} against
{reach} the @t +hospital,station,airport,top,town,village,city,house,store,shop,office,hotel,building,border,beach,coast,summit,school > s={get} to the; c={get} to the; m={get} to the
{choose} @tp !to,between,from > s={pick}; f={select}; c={pick} | {go} with; m={select} | {pick}; h={pick}
{pick} @tp !up,out,on,by > f={select} | {choose}; m={choose} | {select}
{select} @tp !from > s={pick} | {choose}; c={pick}; m={choose}; h={pick}
{pay} @num %cost,costs,bill,price > f={cover} | {fund}; m={cover}; h={cover}; s={cover}; c={cover}
{cost} $ > c={come} to $; m={come} to $
{buy} @tp !into,time,happiness -friendship,love,friends,happiness > f={purchase}
{close} @tp !down,off,to,with,in,by,the > s={shut}; c={shut}; m={shut}
{close} until/for/on > s={shut} until
{collect} @tp > s={gather}; f={gather}; m={gather}
{gather} @t > s={collect}; f={collect}; m={collect}; c={collect}
{complete} @tp > s={finish}; c={finish}; m={finish}; h={finish}
{change} the/their/our/your/my/his/her %way,ways,plan,plans,brightness,name,date,dates,design,text,rules,settings,size,shape > f={alter} the
{check} that > f={confirm} that | {verify} that; m={make} sure that; s={make} sure that; c={make} sure
{check} your -for > f={examine} your | {review} your; c={go} through your; m={look} through your
{decide} to > m={choose} to; f={choose} to
{develop} a/an/new %app,product,products,plan,system,tool,tools,website,software,program > s={build} a | {make} a
{discover} @t > s={find}; c={find} | {come} across; m={find}
{earn} @num !one > c={make}; s={make}; m={make}
{explain} that > s={say} that; f={state} that; h={say} that
{fall} by/slightly/sharply/to > f={decline} by; s={go} down by; c={drop} by; m={drop} by | {go} down by; h={drop} by
{rise} by/slightly/sharply/to > f={increase} by; s={go} up by; c={go} up by; m={increase} by | {go} up by
{increase} the/our/your/their > s={raise} the; c={raise} the | {bump} up the; m={raise} the
{find} that > m={discover} that
{finish} the/this/that/my/your/our/his/her > f={complete} the; m={complete} the
{hold} a/an/the %meeting,session,event,class,conference > s={have} a | {run} a; c={have} a | {run} a; m={run} a; f={conduct} a
{improve} the/these/this/those/their/your/our > f={enhance} the
{live} in > f={reside} in
{look} at @n %data,results,figures,numbers,report,evidence,contract,plan,plans,proposal > f={examine} | {review}
{make} it possible to > s={let} people; c={let} people; f={enable} people to; m={allow} people to; h={let} people
{mention} @t -notes,note > f={note}; m={bring} up; c={bring} up
{move} to @n %flat,house,city,town,towns,country,apartment,office,offices,village,countryside,area > f={relocate} to
{need} to @v > s={have} to; c={have} to; m={have} to
{need} @n !to,more,help > f={require}
{organize} @tp > s={set} up; c={put} together | {set} up; f={arrange}; m={arrange}
{own} @t > s={have}; c={have}; h={have}
{plan} to > c={aim} to; f={intend} to; m={aim} to | {intend} to
{present} the/a/an/this/these/our/their %figures,results,data,plan,plans,numbers,report,findings,budget > s={show} the; c={go} through the | {show} the; m={go} through the
{prevent} @t > s={stop}; c={stop} | {keep}; m={stop}; h={stop}
{stop} @t %from > f={prevent}; m={prevent} | {keep}; c={keep}
{produce} @t > s={make}; c={make}; m={make}; h={make}
{protect} @t -from,against > f={safeguard}; m={look} after; c={look} after; s={look} after
{publish} @tp > s={put} out; c={put} out; f={release} | {issue}; m={release} | {put} out
{refuse} to > f={decline} to; m={decline} to
{remove} @tp %wheel,wheels,lid,cover,coat,shoes,label,tape,case,jacket,tire,top > s={take} off | {take} away; c={take} off; m={take} off | {take} away
{repair} @tp > s={fix}; c={fix}; m={fix} | {mend}; h={fix}
{replace} the/this/a/an/your/our/their/old/his/her -with,by %pipe,pipes,bulb,bulbs,battery,batteries,tire,tires,filter,filters,part,parts,window,windows,lock,locks,screen,cable > s={change} the | {swap} the; c={swap} out the; m={change} the
{report} that > s={say} that; c={say} that; f={state} that; m={say} that; h={say} that
{review} @t !of,from > s={look} over | {check}; c={go} over; f={examine} | {assess}; m={look} over | {go} over
{say} that > f={state} that
{solve} @t %problem,problems,issue,issues,bug,bugs,dispute > c={fix} | {sort} out; f={resolve}; m={resolve}; s={fix}
{stay} @j > f={remain}; m={remain}
{stay} in/at/on @n -hotel,hotels,hostel,flat,apartment,house,touch,shape,night,nights,bed,room,home,weeks,days > f={remain} in
{remain} @j > s={stay}; c={stay}; m={stay}; h={stay}
{support} the/our/your/their/this/local/small/good *zoo,zoos,plan,idea,ban,law,candidate,charity,charities,team,government,governments,ones,proposal,farmers > s={back} the | {help} the; c={back} the; m={back} the
{take} care of > s={look} after; c={look} after; m={look} after; f={attend} to
{look} after @n > m={take} care of; c={take} care of
{take} place on/in/at > s={be} on; c={be} on; m={be} on | {happen} on; f={be} held on; h={be} on
{talk} to @n -doctor,lawyer,police,nurse,vet,shop,store,bank,company,office,hotel,school,internet,server > f={speak} with; m={speak} to; c={chat} with | {chat} to
{think} that/it/they/he/she/this/these/we > f={believe} that; m={believe} that
{believe} that/it/they/he/she/this/these/we > s={think} that; c={think} that; m={think} that; h={think} that
{throw} away @tp > f={discard}; m={discard} | {throw} out; c={toss} out; h={discard}
{hand} out @n > f={distribute}; m={give} out; s={give} out; c={pass} around; h={share}
{turn} off @n > m={switch} off; f={switch} off
{turn} on @n > m={switch} on; f={switch} on
{understand} the/this/a/an/how/why/what > m={grasp} the; f={comprehend} the
{wait} for @n > f={await}
{want} to @v ~pl > m=would like to
{want} a/an/the/more/some > f={seek} a
{wash} the/your/a > s={clean} the; c={clean} the; m={clean} the; f={clean} the
{help} to @v > s={help}; h={help}; c={help}
{help} @o > f={assist}
{arrive} @i !at > c={turn} up | {show} up; s={come}; m={come}
{appear} to > s={seem} to; c={seem} to; m={seem} to
{ask} whether > s={ask} if; c={ask} if; f={inquire} whether; m={ask} if; h={ask} if
{ask} if > f={ask} whether; m={ask} whether
{ask} for @n > f={request}; m={request}; h={request}
{attach} @tp > s={add} | {include}
{avoid} @t %coffee,alcohol,sugar,caffeine,food,foods,drinks,crowds > s={keep} away from; c={steer} clear of; m={stay} away from
{begin} @t > s={start}; c={start} | {kick} off; m={start}
{begin} @i !with,by > s={start}; c={start} | {kick} off; m={start}
{start} @i !with,by,up,over,off,out,from ^get,gets,got,getting > f={begin}; m={begin} | {get} under way
{start} the/work @t > f={begin} the; m={begin} the
{start} to @v > f={begin} to; m={begin} to
{bring} together > f={unite}
{cause} a/an/the/problems/delays/damage > s={lead} to a; f={result} in a; m={lead} to a; c={lead} to a
{cook} @tp !with,in %dinner,lunch,meal,meals,portions,breakfast,supper,soup > c={make}; m={prepare}; f={prepare}
{create} a/an/new/the/more > s={make} a; c={make} a | {put} together a; m={make} a | {develop} a; h={make} a
{destroy} @tp > c={wreck}; m={wreck}; s={ruin}
{end} @i !up,with,in &meeting,film,class,event,game,match,show,course,war,party,lesson,season,campaign > f={conclude}; m={finish} | {close}; s={finish}
{fill} in the %form,forms,survey,questionnaire,application > f={complete} the; m={complete} the
{follow} the/these/those/this/our %rules,rule,instructions,steps,advice,guide,law,laws > c={stick} to the; f={adhere} to the; m={stick} to the
{get} better > f={improve}; m={improve}; h={improve}
{get} worse > f={deteriorate}; m={worsen}; h={worsen}
{go} live > f={launch}; m={launch}; c={launch}; h={launch}
{limit} the/how/your/our > c={cap} the; m={cap} the; f={restrict} the
{make} mistakes > c={slip} up; m={get} things wrong; f={make} errors; s={get} things wrong
{notice} @t > s={see}; c={spot}; m={see} | {spot}; f={observe}; h={see}
{prepare} for @n ~pa > s={get} ready for; c={get} ready for; m={get} ready for
{raise} @t %money,funds > c={bring} in; m={collect}; f={secure}
{raise} @t %price,prices,fee,fees,rent,rents,rate,rates,tax,taxes > f={increase}; m={increase}; c={put} up | {bump} up; s={increase}
{receive} @t -payment,payments > s={get}; c={get}; m={get}; h={get}
{relax} @i > c={take} it easy
{run} a/an/the/his/her/their/our/its %pharmacy,shop,store,business,company,farm,hotel,restaurant,bakery,school,office,cafe,firm,program,department,team -audit,check,report,scan,test > f={operate} a | {manage} a; m={manage} a; s={manage} a
{save} a lot of money > c={save} a ton of money; m={save} plenty of money; f={save} a considerable amount of money
{share} @t %information,details,data,news,results -with > c={pass} on; m={pass} on; f={distribute}
{speak} to -problem,problems,issue,need,needs > f={talk} with; c={talk} to; m={talk} to; s={talk} to
{spend} the night > m={stay} overnight; f={remain} overnight; h={stay} overnight; s={stay} for the night
{study} @t %effects,effect,results,data,samples,impact > f={examine}
{test} the/this/a/an/our/your %brake,brakes,recipe,app,product,system,machine,game,engine,lights > s={try} the | {check} the; c={try} out the; m={try} out the
{worry} about ~ng > f={be} concerned about; m={be} concerned about
{write} to us > f={contact} us; c={drop} us a line; m={contact} us; h={contact} us
{write} a list > f={prepare} a list; c={jot} down a list; m={make} a list; s={make} a list
{come} in +black,white,blue,red,green,gray,grey,navy,pink > m={be} available in; f={be} available in
{be} made from > f={be} produced from
{have} had to > m={have} been forced to; c={have} needed to
{be} looking for > f={be} searching for; m={be} searching for; h={be} seeking
{be} separated from > s={be} apart from; m={be} kept apart from
{be} easy to follow > f={be} straightforward to follow; m={be} simple to follow
{be} not allowed > f={be} not permitted; m={be} not permitted
{be} open to %public,visitors,everyone,members,residents > f={be} available to
{be} full of > c={be} packed with; m={be} packed with; f={be} filled with
{be} good at > f={be} skilled at; m={be} skilled at
{be} sorry for !him,her,them,you,your,me,us > f={apologize} for; m={apologize} for; c={be} sorry about
{be} sorry about > f={apologize} for; m={apologize} for
{be} responsible for > s={be} in charge of; c={be} in charge of; m={be} in charge of
{be} close to +the,a,an,my,our,your,its > f={be} near; m={be} near; h={be} near
{be} worried about > f={be} concerned about; m={be} concerned about
{be} afraid of > f={fear}; h={fear}; m={fear}; c={be} scared of
could you @s > f=would you be able to; c=can you; s=can you; m=would you; h=can you
more than a third of ^no,not,never,any,much,little,far,many,even,isn't,aren't,wasn't,weren't,don't,doesn't,didn't,won't,can't,cannot,wouldn't,shouldn't,couldn't > s=over a third of; h=over a third of
more than @num !one,two,once ^no,not,never,any,much,little,far,many,even,isn't,aren't,wasn't,weren't,don't,doesn't,didn't,won't,can't,cannot,wouldn't,shouldn't,couldn't > f=over | in excess of; m=over; c=over; s=over; h=over
less than @num ^no,not,never,any,much,little,far,many,even,isn't,aren't,wasn't,weren't,don't,doesn't,didn't,won't,can't,cannot,wouldn't,shouldn't,couldn't > m=under; c=under; s=under; h=under
only @num > c=just; m=just; h=just; s=just
only a > c=just a; m=just a; h=just a
additional @pre > s=extra | more; c=extra; m=extra | further; h=extra
[temporary] @pre > s=short-term; f=interim; m=short-term | interim; c=short-term
[cheaper] > f=less expensive; m=less expensive | more affordable; c=more affordable
[expensive] > s=costly; c=pricey; f=costly; m=costly; h=costly
[easy] !going > f=straightforward | simple; m=simple
[important] @pre !part,work,day,people,news,thing,things,person > f=significant | valuable; c=key; m=key | valuable; s=key; h=key
[small] +dog,dogs,child,children,boy,girl,house,farm,garden,village,town,drops,holes,hole,bag,box,room,table,pool,family,island,bird,birds,cat > c=little; s=little
[big] @pre !deal,brother,sister,data,city,name > f=large | substantial; m=large
[sure] > f=certain; m=certain
[short] @pre +section,session,meeting,break,visit,message,note,talk,speech,guide,summary,reply,walk,training,sentences,trip > f=brief; m=brief; c=quick
[rich] +family,families,people,man,woman,country,countries,owner,owners,customers > f=wealthy; m=wealthy; h=wealthy; c=well-off
rich and @j > f=wealthy and; m=wealthy and; c=well-off and
[ill] > c=sick; s=sick
[correct] > c=right; s=right; m=right; h=right
[wrong] @pre +answer,number,address,size,date,name,order,price > f=incorrect; m=incorrect
[main] @pre ^the,our,your,their,his,her,its,my !street,road,course > f=principal | primary; c=biggest | top; m=primary
[nice] @pre > f=pleasant; m=pleasant | lovely; s=good; c=great
[hopeful] > f=optimistic; m=optimistic; c=upbeat
[cruel] > m=inhumane; f=inhumane; s=unkind; c=mean
[busy] @pre +street,streets,road,roads,station,market,town,city > m=crowded; c=packed
[fresh] @pre +pair,towel,towels,start,idea,ideas > m=new; f=new
[heavy] +snow,rain,traffic ^the,this,a > c=a lot of; s=a lot of; m=a great deal of
[difficult] !and,or > s=hard; c=tough | hard; m=hard | tough; h=hard
[hard] +to > f=difficult; m=difficult | tough; c=tough
hard, but > f=difficult, but; m=difficult, but; c=tough, but
[impossible] !to &is,was,be,not > m=out of reach; c=out of the question
many @pre !of,times,more > c=lots of | plenty of; s=a lot of; f=numerous; m=a lot of | plenty of
many of @n > f=a large number of; m=a lot of; c=lots of
several @pre > c=a few | a bunch of; s=a few | some; m=a number of | a few; f=a number of | multiple
a few @pre !minutes,days,weeks,hours,months,years,seconds,times,more > f=a small number of | several; m=a handful of | several; c=a handful of; s=some
some of @n > f=a number of
the whole > f=the entire; m=the entire
every day !or > h=daily; f=daily; m=each day; c=each day
every evening/morning/week/month/year !or > m=each evening; f=each evening
every @pre !time,day,evening,morning,week,month,year,other,few,possible,single > m=each; f=each
residents @pl > s=locals | people in the area; c=locals; m=local people; h=locals
<employee> > s=<worker>; m=<worker>; c=<worker>
<company> !name ^me,him,her,them,good,keep,of > s=<business>; c=<business>; m=<business> | <firm>; h=<firm>; f=<organization>
<store> ^app,online,play,department,grocery,general !page,pages,listing,listings,front > c=<shop>; m=<shop>
<shop> !page,pages,listing,listings,floor,window,assistant > m=<store>; c=<store>
<picture> !filter,filters,editor,editors,editing,app,apps,booth,shoot,album,quality,size,library,frame,frames,book,gallery,id > f=<image>; m=<image>
<photo> !filter,filters,editor,editors,editing,app,apps,booth,shoot,album,quality,size,library,frame,frames,book,gallery,id > f=<photograph>; m=<picture>; s=<picture>
<trip> > f=<journey>; m=<journey>
<problem> !solving,child ^math > f=<issue>; c=<issue>; m=<issue>
<parcel> > m=<package>; c=<package>; f=<package>; s=<package>
<phone> &by !number,call > f=<telephone>
children > c=kids
people @pl !who,with,in,of,from,on,at,over,under > c=folks
advice !is,was,of ^of,medical,legal,financial,professional,tax,health > c=tips; f=guidance; m=guidance
information !is,was,desk,technology,system ^this,that,little,much,of > c=info; m=details; s=details; f=details; h=details
the trouble @end &for,about,by > f=the inconvenience; m=the inconvenience; c=the hassle; s=the problem
the rest @end > m=the remainder; f=the remainder; c=everything else; s=what is left
the beginning @end > m=the start; f=the outset; c=the start; s=the start; h=the start
at the beginning, > m=at the start,; f=at the outset,; c=at the start,; s=at the start,; h=at first,
at the end of the !day > m=at the close of the; f=at the close of the
until the end of the month > c=through the end of the month; f=through the end of the month; m=for the rest of the month; s=for the rest of the month
on the same day > m=that same day; c=that same day; s=that day; h=that day; f=the same day
on weekdays > m=from Monday to Friday; s=from Monday to Friday
during that time > m=in that period; f=during that period; c=in that time; s=in that time
at the moment @g > f=currently; m=for now; c=right now; s=now; h=now
in my opinion, > c=I think; s=I think; h=I think; f=in my view,; m=to my mind, | in my view,
of course, > c=sure,; m=naturally,; f=naturally,
later, @s > f=subsequently,; m=after that,; c=after that,; s=after that,; h=then
later in the day > h=later; c=later on; s=later on
then @s !, > f=subsequently,; m=after that, | next,; c=next, | after that,; s=next,
finally, @s > f=lastly,; m=last of all,; c=last of all,; s=last,; h=last,
again @end > f=once more; m=once more
soon @end ^as > f=shortly; m=before long
still @v ~pl > f=continue to; m=continue to
these days > f=at present; h=now; s=now; m=nowadays
nowadays > s=now; h=now; c=these days; m=these days; f=at present
now @end ^until,by,from,right,just,for > m=these days; c=these days; f=at present
together with > s=with; h=with; m=along with; c=along with
along with > s=with; h=with; m=together with
near @n ^the > c=close to; m=close to; s=close to
next to !nothing > m=beside; f=beside
on top of !that,this,it,all,those,these > h=on; s=on
because of > m=due to; f=owing to
although @cl > c=even though; m=even though | though; s=though; h=though
once opened, > s=after opening,; c=after you open it,; m=after opening,; f=after opening,
as soon as possible > c=as soon as you can; f=at the earliest opportunity
quickly @end > c=fast; s=fast; m=rapidly | fast; f=rapidly; h=fast
quickly and @r > c=fast and; m=rapidly and; f=rapidly and
immediately @end > c=right away | at once; m=at once | right away; s=right away; h=at once
immediately after > c=right after; m=right after | straight after; s=right after; h=right after; f=directly after
usually @x > m=normally | generally; f=generally | typically; c=normally; s=normally
often @x !as,than ^how,more,most,very,too > f=frequently; m=frequently | regularly
as well @end > c=too; h=too; s=too; m=too
too much @end &them,it,you,me,him,her,us > f=excessively
very @r !much,few,many,little,first,best,last,same,own > c=really
thank you for > c=thanks for; h=thanks for
thanks for > f=thank you for; m=thank you for
let me know if > m=tell me if; h=tell me if; s=tell me if; c=just shout if
let us know if > m=tell us if; h=tell us if; s=tell us if; c=just shout if
if you need anything else > f=should you require anything further; m=if there is anything else you need; c=if you want anything else
do not forget to > f=remember to; m=remember to; s=remember to
make sure you > f=ensure that you; m=take care to; s=be sure to; c=be sure to
is known for > f=is recognized for
looking forward to > c=excited about
clean up @end > m=clear up
is/are going to @v > f=will; h=will; s=will
is/are due to @v > s=should; c=should; f=is scheduled to; m=is set to; h=should
is/are due to finish by > s=should be finished by | should end by; c=should be done by | should wrap up by; f=is scheduled for completion by; m=should be finished by | is set to finish by; h=should finish by | should end by
{take} @span > f={require}
{need} @span > f={require}
about @num &for,at,in,of,after,takes,take,took,need,needs,costs,cost,lasts,last,weighs,is,are,was,were,with,has,have,had,on,by,to,needed,every > c=around; m=around | roughly; f=approximately
around @num &for,at,in,of,after,takes,take,took,need,needs,costs,cost,lasts,last,weighs,is,are,was,were,with,has,have,had,on,by,to,needed,every > c=about; m=about | roughly; f=approximately; s=about
{suggest} a/an/the/this/some %campaign,plan,idea,change,changes,name,solution,design > f={propose} a; c={pitch} a; m={propose} a | {put} forward a
{come} with a/an/two/three/four %warranty,guarantee,case,charger,cable,battery,stand,bag,manual,cover,lid,strap,remote > f={include} a; m={include} a; s={have} a; c={have} a; h={have} a
easy to @v > f=straightforward to | simple to; m=simple to; c=simple to
easier to @v > f=simpler to; m=simpler to; c=simpler to
{have} doubled > m={have} grown twofold; f={have} increased twofold
at least @num ^not > m=a minimum of; f=a minimum of
hurt your/his/her/my/their %eyes,back,skin,ears,hands > f={strain} your; m={strain} your
{tell} us/me/them/him/her/you/people/everyone/customers/residents/staff that > f={inform} us that; m={inform} us that; c={let} us know that; s={let} us know that
{enter} the %room,building,house,kitchen,museum,store,shop > c={go} into the; s={go} into the; m={go} into the
{fit} @t %bottle,umbrella,laptop,people,books > m={hold}; f={accommodate}; s={hold}; c={hold}
{hold} a @x %laptop,bottle,phone,book > m={fit} a; c={fit} a; s={fit} a; f={accommodate} a
{charge} in > m={recharge} in; f={recharge} in
{store} the/your > s={keep} the; c={keep} the; m={keep} the; h={keep} the
{have} to @v ^not,n't,don't,doesn't,didn't,will,would,may,might,could,should,to,have,has,had > m={need} to; c={need} to; s={need} to
have/has to @v ^not,n't,don't,doesn't,didn't,will,would,may,might,could,should,to > f=must
{deliver} @tp %parcel,parcels,package,packages,letters,food,meals,order,orders,groceries > s={bring}; c={drop} off
{build} @tp !on %bridge,house,houses,home,homes,wall,fence,shed,building,buildings,tower > f={construct}; m={construct}; c={put} up
{prepare} the/a/an/your/our/dinner/lunch %dinner,lunch,meal,report,list,soup,sauce,breakfast > s={make} the; c={make} the
{include} @t ~ng %lane,lanes,pool,garden,section,chapter,map,gym,library,playground > f={feature} | {incorporate}; m={feature} | {have}; s={have}; c={have}; h={have}
most people > f=the majority of people; m=the majority of people
most of them > f=the majority of them; m=the majority of them
slightly @end > c=a little | a bit; s=a little
at first, > m=to begin with,; c=in the beginning,; s=to start with,; f=initially,; h=first,
[broken] @end &or,is,was,arrived,are,were > f=damaged; m=damaged
[happy] +to,that,about > f=pleased; m=pleased | glad; c=glad; s=glad
[happy] +with > f=pleased; m=pleased
[simple] +language,words,English,terms,sentences > m=plain; f=plain; s=plain
[simple] +task,process,question,matter,method,design,answer > f=straightforward
[extra] @pre ^an,a,the,any,no,one,two,three,four,five,your,our,their > s=more; c=more; f=additional; m=additional | further
extra @pre > f=additional; m=additional
[large] @pre !number,numbers,part,amount,amounts,scale,quantity,extent,majority > c=big; s=big; m=big
at first @g !, ^look,looks,looking,looked > f=initially; h=first; m=initially; c=in the beginning; s=to start with
more than a ^no,not,never,any,much,little,far,many,even,isn't,aren't,wasn't,weren't,don't,doesn't,didn't,won't,can't,cannot,wouldn't,shouldn't,couldn't +month,week,year,day,decade,mile,century,hour,dozen,hundred,thousand,million > h=over a; s=over a; c=over a; m=over a
at the age of @num > h=at; s=at; c=at
most/some/many of them +said,say,told,want,wanted,have,had,are,were,live,lived,need,needed,use,used,felt,feel > h=most
{approve} the/a/an/this > c={sign} off on the
{refund} half/all/part/some > s={pay} back half; c={give} back half; m={return} half; f={reimburse} half
{become} +bored,tired,ill,sick,angry,cold,hot,wet,dirty,worse,better,older,hungry,nervous,rich,difficult,harder,easier > s={get}; c={get}; h={get}; m={grow}
{last} for @x > s={go} on for; c={go} on for; m={continue} for; f={persist} for
{last} @span &session,meeting,class,course,film,movie,show,event,lesson,tour,talk,concert > m={run} for; c={go} on for; s={take}
{harm} the/your/our/their > s={be} bad for the; c={be} bad for the; m={spoil} the; f={damage} the
look forward to your reply > c=hope to hear from you soon; s=hope to hear from you soon; m=look forward to hearing from you; f=await your reply
under @num > f=less than; s=less than
{speak} to @t -problem,problems,issue,need,needs > s={talk} to; c={talk} to; m={talk} to; f={speak} with
{start} @i !with,by,up,over,off,out,from &meeting,match,game,show,party,conference,festival,event,campaign,season,work,sale ^get,gets,got,getting > c={kick} off | {get} going
{buy} @t !into,time,happiness -friendship,love,friends,happiness > c={get} | {pick} up; m={purchase} | {get}
{send} the/your/our/their/this/these %copy,draft,numbers,report,file,document,documents,details,figures,invoice -back > f={forward} the | {dispatch} the
{send} a/an/the/your %replacement,package,parcel,order,team -back > f={dispatch} a
really @j > f=very
{fix} @t %problem,problems,issue,issues,bug,bugs,error,errors > f={resolve}
{fix} @t %car,bike,roof,pipe,pipes,road,roads,bridge,door,furniture,machine,shower,window > f={repair}
{finish} the/this/that/my/your/our/his/her %report,work,job,project,meeting,task,tasks > c={wrap} up the
{reduce} @tp > s={cut}; c={cut} | {bring} down; m={cut}; h={cut}
{reduce} @tp *risk,cost,costs,price,prices,number,amount,errors,stress,friction,rate,waste,noise > f={decrease} | {lower}
{cancel} @tp *flight,flights,meeting,meetings,event,trip,party,match,game,class,classes,show,wedding,concert,train,trains,holiday > s={call} off; c={call} off; m={call} off
{visit} @t %friend,friends,grandmother,grandfather,grandparents,parents,aunt,uncle,cousin,museum,zoo,castle > s={go} to see; m={go} to see; c={go} to see
{check} @t !in,on,out,for,with,that,if,whether,your,back -for > f={examine} | {review}
{check} @t !in,on,out,for,with,that,if,whether,your,back -for %dates,date,contents,contract,list,report,numbers,figures,page,pages,text,draft,details,requirements,results,budget,row,homework,facts > c={go} over | {take} a look at; m={look} over | {go} over
{give} away @n %books,book,clothes,toys,furniture,shoes > m={pass} on; c={pass} on
{contact} us/me/them/him/her > c={get} in touch with us; m={get} in touch with us
with no @pre !one,more,other,longer,less,such,intention > f=without any; m=without; s=without; c=without any
by hand @g > f=manually; m=manually
so that @cl ^is,was,be > h=so; c=so; s=so
each @pre !other,time,one,side,hand,end,eye,foot,ear,arm,leg,parent,half,of,way,person,member ^of,from,to,in > c=every; s=every
a single @pre ^not,without,in,into,of,as ~mid > c=just one; s=just one; m=just one
{show} the/a/an/your &screen,page,app,tool,table,chart,map,label,listing,website,site,dashboard,window,tab,menu > f={display} the; m={display} the
{keep} the/a/your/all/every %original,copy,copies,file,files,receipt,receipts,record,records,documents,backup > f={retain} the
{let} you/us/them/people/users/customers/visitors/readers/anyone @v !know,down,go > f={allow} you to; m={allow} you to
{give} a/an/the %result,answer,list,view,figure,reason,summary,overview,estimate,example > f={provide} a; m={provide} a
{explain} how > c={show} how; s={show} how; f={describe} how; m={describe} how
{be} built for > f={be} designed for; m={be} designed for; c={be} made for; s={be} made for
{be} designed for > s={be} made for; c={be} made for; m={be} built for
{suit} @t !up > s={be} right for; c={be} right for; m={be} a good fit for
{state} that > s={say} that; c={say} that; h={say} that; m={say} that
it may @v !be,have > c=it might; s=it might; m=it might
it may be/have > c=it might be; s=it might be; m=it might be
there may be > c=there might be; s=there might be; m=there might be
inside the/a/an/your/our/their/this > f=within the; m=within the
{see} whether > c={see} if; s={see} if; h={see} if
{know} whether > c={know} if; s={know} if; h={know} if
{check} whether > c={check} if; s={check} if; h={check} if
{tell} whether > c={tell} if; s={tell} if; h={tell} if
{see} if > f={see} whether; m={see} whether
{check} if > f={determine} whether; m={check} whether
{confirm} that > c={make} sure; s={make} sure that; m={make} sure that
{appear} in/on/under/above/below/beside/next/at ^to > c={show} up in; s={show} up in
{show} up in/on/under/at > f={appear} in; m={appear} in
such as > c=like; s=like
rather than a/an/the/your/our/their/its/his/her/this/these > c=instead of a; s=instead of a; m=instead of a
a bit @j > f=slightly; m=slightly
as soon as @cl > h=once; m=once; s=once
{carry} on @end > f={continue}; m={continue}; h={continue}
{return} to @n !normal,work > c={go} back to; s={go} back to
[beautiful] @pre > m=lovely; c=gorgeous
[strange] > c=odd; m=odd; s=odd
[clever] > c=smart; s=smart
[famous] > f=well-known; m=well-known; s=well-known
[dangerous] > f=hazardous
[wonderful] > c=great; f=excellent; s=great
[terrible] > c=awful; m=awful
[huge] > f=very large; s=very big; m=enormous
[tiny] > f=very small; s=very small
<movie> !theater,theaters,star,stars > f=<film>; m=<film>
<film> !star,stars,maker,festival,studio > c=<movie>; s=<movie>
<boss> ^like > f=<manager>
chance to @v > f=opportunity to; m=opportunity to
<mistake> ^by > f=<error>; m=<error>
<error> !message,messages,code,codes,page,log,rate,rates,correction,handling ^of > s=<mistake>; c=<mistake>
the start of > f=the beginning of; m=the beginning of
<car> !park,parks,door,seat,seats,insurance,wash,key,keys,crash,park,rental,by ^by > f=<vehicle>
{understand} how/why/what > c={get} how
a single @pre ^not,without,in,into,of,as > h=one
<photo> *my,your,friend,friends,dog,cat,kid,kids,selfie,phone,trip,vacation !filter,filters,editor,editors,editing,app,apps,booth,shoot,album,quality,size,library,frame,frames,book,gallery,id > c=<pic>
`;

const NUMW = /^(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety|hundred|half|several)$/, PART = /^(?:up|out|off|down|over|on|into|away|back|through|around|together|for|with|from|as|by|to|at|of|in|about)$/, AFTER = /^(?:and|but|or|because|when|if|on|in|at|by|for|to|after|before|until|within|this|next|last|every|early|late|today|tomorrow|yesterday|soon|again|now|later|from|with|during|near|under|as|so|while)$/;
const isNum = t => !!t && (t.k === 'n' || t.t === '$' || t.t === '\u00A3' || t.t === '\u20AC' || NUMW.test(t.lc));
// @t an object follows   @tp the same, or a passive ("was chosen")   @d @n a noun phrase follows   @num a number follows   @v a verb follows   @j an adjective follows   @i nothing follows but time or place   @end the clause ends here
// @pre in front of a noun   @cl a clause follows   @s start of a sentence   @o a person follows   +a,b next word must be one of these   !a,b must not be   ^a,b previous must not be   %a,b one of these comes later in the sentence   &a,b previous must be   -a,b none of these near it in the sentence   *a,b one of these near it, before or after   ~pa not a past form   ~mid not at the start of a sentence   ~ng not the -ing form   @span a number and a unit of time follow   ~pl the subject is I, you, we, they or a plural
export function guard(spec) {
  const bits = spec.split(/\s+/).filter(Boolean), at = bits.filter(b => b[0] === '@').map(b => b.slice(1)), list = k => { const b = bits.find(x => x[0] === k && x.length > 1); return b ? new Set(b.slice(1).split(',')) : null; }, not = list('!'), must = list('+'), prev = list('^'), later = list('%'), prevOk = list('&'), never = list('-'), near = list('*'), noPast = bits.includes('~pa'), mid = bits.includes('~mid'), plural = bits.includes('~pl'), noIng = bits.includes('~ng');
  return (c, i, j, code) => {
    const { W, tk, lex } = c, n = W(j + 1), nt = tk[j + 1], p = W(i - 1), w = W(i), noun = q => lex.can(q, 'N') || lex.can(q, 'S'), end = !nt || nt.k === 'p' && nt.t !== '-' && nt.t !== '$' && nt.t !== '\u00A3' && nt.t !== '\u20AC';
    if (not && (not.has(n) || nt && not.has(nt.t))) return false; if (must && !must.has(n)) return false; if (prev && prev.has(p)) return false; if (prevOk && !prevOk.has(p)) return false; if (noIng && /G/.test(code)) return false; if (nt && nt.t === '-' && !nt.sp || tk[i - 1] && tk[i - 1].t === '-' && !tk[i].sp) return false;
    if (!code && i === j && c.starts.has(i) && lex.can(w, 'V') && lex.can(w, 'N')) return false;
    if (mid && c.starts.has(i)) return false; if (noPast && /D|P/.test(code) && !/V/.test(code)) return false; if (near) { let ok = false; for (let k = i - 7; k <= j + 8; k++) if (near.has(W(k)) && c.sentOf[k] === c.sentOf[i]) ok = true; if (!ok) return false; }
    if (never) for (let k = i - 9; k <= j + 9; k++) if (never.has(W(k)) && c.sentOf[k] === c.sentOf[i]) return false;
    if (later) { let ok = false; for (let k = j + 1; k <= j + 9 && tk[k] && !/^[.!?;:,]$/.test(tk[k].t); k++) if (later.has(tk[k].lc)) { ok = true; break; } if (!ok) return false; }
    if (code) { // a verb: it must stand where a verb can stand
      if (DET.has(p) && !/^(?:that|this|all|both|each|some|many|few|these|those)$/.test(p) || /'s$/.test(p) && !/^(?:it|he|she|that|let)'s$/.test(p)) return false; if (/G/.test(code) && (DET.has(p) || lex.is(p, 'J') && !BE.has(p) || n === 'of' || c.starts.has(i) && !/^(?:the|a|an|your|our|my)$/.test(n))) return false; if (/D|P/.test(code) && !/V/.test(code) && lex.is(p, 'J') && !BE.has(p) && !HAVE.has(p)) return false; if (/V/.test(code) && noun(w) && !/D|P/.test(code) && lex.is(p, 'J') && !c.starts.has(i)) return false; if (/^(?:n't|not)$/.test(p) && /D/.test(code) && !/V/.test(code)) return false; }
    const passive = BE.has(p) && /P/.test(code) || BE.has(W(i - 2)) && /ly$|^(?:also|not|now|often|then|still|just|already)$/.test(p) && /P/.test(code);
    if (plural) { let k = i - 1; while (/^(?:still|also|really|just|often|always|now|usually)$/.test(W(k))) k--; if (!/^(?:i|you|we|they)$/.test(W(k)) && !lex.is(W(k), 'S') || MODAL.has(W(k))) return false; }
    for (const a of at) {
      if (a === 't' || a === 'tp') { if (passive) { if (a === 't' || !(end || AFTER.test(n))) return false; continue; } if (end || PART.test(n) || /^(?:that|and|but|or|if|when|is|are|was|were|will|not|it's)$/.test(n)) return false; if (!(DET.has(n) || isNum(nt) || OBJ.has(n) || noun(n) || lex.can(n, 'J') || /'s$/.test(n) || /^[A-Z]/.test(nt.t))) return false; if (/^(?:well|very|too|so|again|more|less)$/.test(n)) return false; if (code === 'Z' && noun(w) && !DET.has(n) && !lex.is(n, 'S') && !lex.is(n, 'J')) return false; }
      else if (a === 'n') { if (!nt || (nt.k === 'p' && !isNum(nt)) || PREP.has(n) || !(DET.has(n) || isNum(nt) || OBJ.has(n) || noun(n) || lex.can(n, 'J') || /^\p{Lu}/u.test(nt.t)) || lex.is(n, 'R') && !noun(n)) return false; if (code && passive) return false; }
      else if (a === 'span') { let k = j + 1; if (!isNum(nt) && !/^(?:about|around|only|just|less|more|over)$/.test(n)) return false; while (k < j + 5 && (isNum(tk[k]) || /^(?:about|around|only|just|less|more|than|over|a|few)$/.test(W(k)))) k++; if (!/^(?:minutes?|hours?|days?|weeks?|months?|years?)$/.test(W(k)) || passive) return false; } else if (a === 'num') { if (!isNum(nt) || passive) return false; } else if (a === 'v') { if (!lex.can(n, 'V') || DET.has(n) || nt.k !== 'w' || (noun(n) && !lex.is(n, 'V'))) return false; } else if (a === 'j') { if (!lex.is(n, 'J') || DET.has(n) || noun(n) && !lex.is(n, 'J') || passive) return false; } else if (a === 'r') { if (!lex.is(n, 'R') && !lex.can(n, 'J')) return false; }
      else if (a === 'i') { if (!(end || AFTER.test(n)) || passive || /^(?:the|a|an)$/.test(p)) return false; if (/V|Z/.test(code) && noun(w) && !(PRON.has(p) || p === 'to' || MODAL.has(p) || noun(p) && !lex.is(p, 'J') && (/Z/.test(code) !== lex.is(p, 'S')))) return false; }
      else if (a === 'end') { if (!(end && (!nt || nt.t !== "'"))) return false; } else if (a === 'pre') { if (!nt || nt.k !== 'w' || PREP.has(n) || DET.has(n) || !(noun(n) || lex.can(n, 'J') && noun(W(j + 2)))) return false; if (/^(?:more|most|less|as|so|too|very|how)$/.test(p)) return false; if (/^(?:many|several|a few)$/.test(c.text.slice(tk[i].s, tk[j].e).toLowerCase()) && (!(lex.can(n, 'S') || lex.can(W(j + 2), 'S') || lex.can(W(j + 3), 'S') || n === 'people') || DET.has(p) || /^(?:how|not)$/.test(p) || /'s$/.test(p))) return false; }
      else if (a === 'u') { if (!lex.is(n, 'N')) return false; } else if (a === 'cl') { if (!(PRON.has(n) || DET.has(n) || noun(n) || nt && /^\p{Lu}/u.test(nt.t)) || n === 'of') return false; if (c.starts.has(i) && w === 'because') return false; if (/^(?:only|just|not|mainly|partly|is|was|it's|that's|even)$/.test(p)) return false; } else if (a === 's') { if (!c.starts.has(i)) return false; } else if (a === 'g') { if (!(c.starts.has(i) || end)) return false; } else if (a === 'o') { if (!/^(?:you|us|them|me|him|her|people|customers|users|students|clients|patients|visitors)$/.test(n) || !(!tk[j + 2] || tk[j + 2].k === 'p' || /^(?:with|in)$/.test(W(j + 2)))) return false; }
      else if (a === 'pl') { if (c.lex.can(p, 'J') && DET.has(W(i - 2)) || DET.has(p) && !/^(?:the|some|many|most|all|these|those|our|local)$/.test(p) || /'s$/.test(p) || nt && nt.t === ',' && !c.starts.has(i)) return false; } else if (a === 'a') { if (!tk[i - 1] || tk[i - 1].k !== 'n') return false; } else if (a === 'x') { if (end) return false; } else if (a === 'w') { if (end || !lex.can(n, 'J') || !lex.can(n, 'N') || DET.has(n)) return false; }
    }
    if (code === 'J' && !at.includes('pre') && !adjSpot(c, i, j)) return false; return true;
  };
}
const NAMES = { s: 'simpler', h: 'shorter', f: 'formal', c: 'casual', m: 'smoother' };
export const WORDING = (() => {
  const rows = { s: [], h: [], f: [], c: [], m: [] };
  for (const line of ROWS.split('\n')) {
    if (!line.trim()) continue; const k = line.indexOf(' > '), left = line.slice(0, k).split(/\s+/), cut = left.findIndex(x => /^[@!+^%~&*-]./.test(x)), pat = (cut < 0 ? left : left.slice(0, cut)).join(' '), spec = cut < 0 ? '' : left.slice(cut).join(' '), ok = guard(spec), parts = line.slice(k + 3).split(/;\s*/);
    // "the/a/an" in the pattern: one row per word, and the answer repeats it
    const slot = /(?:^|\s)((?:[\w@]+\/)+[\w@]+)(?=\s|$)/.exec(pat), words = slot ? slot[1].split('/').filter(x => x[0] !== '@') : [null];
    for (const w of words) { const first = slot ? slot[1].split('/')[0] : '', p = slot ? pat.replace(slot[1], w) : pat, done = []; for (const x of parts) { const [m, out] = [x.slice(0, x.indexOf('=')).trim(), x.slice(x.indexOf('=') + 1)]; if (!rows[m]) continue; const o = slot ? out.split('|').map(y => { const at = (' ' + y + ' ').lastIndexOf(` ${first} `); return at < 0 ? y : y.slice(0, at) + w + y.slice(at + first.length); }).join('|') : out; done.push([m, p, o.trim()]); }
      for (const [m, , o] of done) rows[m].push([p, o, { ok, check: true, own: /@i\b/.test(spec), more: [...new Set(done.filter(d => d[0] !== m).flatMap(d => d[2].split('|').map(y => y.trim())))].filter(y => y && !o.split('|').some(z => z.trim() === y)) }]); }
  }
  const t = {}; for (const k in rows) t[NAMES[k]] = compile(rows[k], { cat: 'word', why: 'Another way to say the same thing here.' }); return t;
})();
