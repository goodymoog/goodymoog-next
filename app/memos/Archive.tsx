'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type CSSProperties, type ReactNode, type DragEvent } from 'react';
import styles from './archive.module.css';
type Folder={owner_id?:string;id:string;parent_id:string|null;name:string;color_hex:string|null;revision:number;trashed_at:string|null};
type Track={owner_id?:string;id:string;original_filename?:string;folder_id:string|null;name:string;recorded_at:string;duration_seconds:number;extension:string;byte_count:number;revision:number;trashed_at:string|null;favorite:boolean;notes:string;purged_at?:string|null;purge_done?:boolean};
type Data={folders:Folder[];recordings:Track[]};
type Pending={blob:Blob; id:string; extension:string; original_filename:string; recorded_at:string; folder_id:string|null; duration_seconds:number; sha256?:string};
const palette=['659ce0','65ae91','d6aa5c','aa90d4','d990a7','65adb9','d75c55','828a99'];
const MAX=50*1024*1024;

function folderTotals(data:Data,id:string){
  const ids=new Set([id]);let changed=true;
  while(changed){changed=false;for(const f of data.folders)if(!f.trashed_at&&f.parent_id&&ids.has(f.parent_id)&&!ids.has(f.id)){ids.add(f.id);changed=true;}}
  const list=data.recordings.filter(t=>!t.trashed_at&&!t.purged_at&&!t.purge_done&&t.folder_id&&ids.has(t.folder_id));
  return {count:list.length,bytes:list.reduce((n,t)=>n+Number(t.byte_count),0),folders:ids.size-1};
}
// Keep cloud tombstones intact, as the protected Mac client does locally.
function dismissalKey(data:Data|null){const owners=new Set([...(data?.folders||[]),...(data?.recordings||[])].map(x=>x.owner_id).filter(Boolean));return owners.size===1?`harmonics.folder-trash.v1.${[...owners][0]}`:null;}
function tombstoneKey(f:Folder){return JSON.stringify([f.id,f.revision,f.trashed_at]);}
function recoverableFolders(folders:Folder[],dismissed:string[]){const keys=new Set(dismissed);return folders.filter(f=>f.trashed_at&&!keys.has(tombstoneKey(f)));}

// MediaRecorder may deliver a final chunk after stop; keep generous headroom.
const STOP_AT=MAX-5*1024*1024;
const ATLAS_ICON='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAtnklEQVR4nO19d5gUVdb+e2+FzpMjTAJmGJgBhhwVFFQMiBHXBMbP/H2GXXddV5c1u7s/dj/jAsquec2rootKUBEBJYcBJjEwgRkmp45Vde/vj+qq6Z7uBgbG/fzD8zz6MN3Vt6rOufeE95x7LvAz/Uw/08/0f0bkRxrXCcCampoqFqWmAo4YV7mBr/8wR0O+E907Gn+kRzl1Yi6qxSPOS674q3egxz5lAXCABN6+rZhpfCbhfEpAY4Wbq1oz1pQetX1/sEWsaXVD0zhkSQAl4bfTOEdJVgL71fkj+ZShSVA0Do3xU32kgScOBopucNRTSnYQRr7yWZQNCVesaDvVoU9aAG3Lbom3ObGAcHIdB59klUUL5wDjHAQAB9Da48f2Q+34bFc9vi1vRmuPH5JAIdDe26oah90i4hdTcnDbmflIi7MioDBw/LQEQQkBpQQCJVA1Dk3Tajmh7xOGZdaFS8tOdtx+C4AvXkx9BY2LQPCARRQKGedQVAbGIxlGCYEkUoBzVLe48fGOOny4tQ41re4wQTDO4VcYhqU78atzR+K8MZnQ2E90NQRJFChkkcKvaF2cY1lA8/wx/rrXW/s7Tr8E0LHihqEWq/yMLNB5jHMEVHbiD0x1YTR2+vD+lhq8sfEQ6tu9sEjUVE2KxkAIwYJJ2fjluSOQ4rLCr2j9e6P/MAmUwCIJCCja/oCm3eVa9PK6/vz+hAXQ/cotZ8oSeUWWhByPX+3/kwZJoASySFHb5sHL31Th3R9q4AlosIgUAMA54FM0jBwUh8UXj8aM/BT4VA1RFthPiiyiAI1zn6pq9zsWvfT8if7uhATgfu2WC0WRvEEJjQuoAzMjRUogChRbq9vw51X7sbmqBbLYuxoCGoNNEnD32YW48fShIARQf8IqCdAnl0gp/Kr6iGPhS384kd8cVwDdr996hkTxCSXEpWi6yiEkaJQIASXBDwCA66aTcYAxDs6Pb0otIoVX0fDqhmq8uK4CPT4VcnA1GGruwrGD8fuLRiHVZYG/H2rv/4Io0Ve4O6A8HLfo5cePd/0xBeD956150PCtKNAsVWOQBAJCCLwBDW1uP1q6/Wj3BOD2a2CcQxIoXFYRSQ4LUlwy4m0yZJGCcw71GEaVEgKLRLHtUBse+Wgvdhxuh1USTLl6AxqKB8fjqctLMC4vEd7AT9suUEIgUMIDqnq9c9HLrx3r2pgC4O8uEHp8iSuddvk8pmpo6fZj26E2fFfRjD11nahv96DbpyKgMbAgYwkJGiVRQIJdQlaSHaOzEjB5aDLGZCcgzWUBh25so+l0i0jR6VWw5PMDeGvTYXM8AAioDAl2GQ/NL8alE7KgaDyq5/VTIVGg4Jx3qgHtDOcNL++MdV1MAahv3XadYBFfOVDbgfe21OCLvQ2oa/NAZRwiJaYK6hNb6SonGA9ojEPj+vWZCTZMz0/BvLGDMWlIEuyyiEAU91XXowTvb63Fkyv3ocMTMFWSxnSVduPpQ3HvOYWwSAIMtfhTJJsswhNQNjnUwGxyw6u+aNdEFQBveSau7r3t217bdDj/7U2H0OYOQBIpRBp+uRF4GSw0zAFBpGA0xqFoDJJAMSY7AVdPzcXc0ZlwWSX4+3g5BIBVErCzph2/fX8X9tZ3wiYJ5j19qoYzRqThsUvGIDfFAd9P2FW1W0T0+NS7XYuWPxvt+6gC+NXFU/5rd33X8tL6zjA/nXNAZcxcBXZZhNMqwiYJoJRA0Rg8fg1uvwqvooFzbnoGpp0GoKh6pDs6KwG3npGPc0ZlQgj+PpQsIkVLjx+PfLQXK3fWh3lJPkVDTrIDiy8ahbOKM6Kupp8CiQKFprF6G8VYcs3ylr7fRwhg1qxZYv3hg99pjE829C/ngF/VYJUEjMiMw7T8FIzNSURusgMJDglWUTeYGuPwBDS09vhR3eLG7poObDvchoqj3XD7VUhC+CoKaAwEwBkj0nHf3EKMzkqAvw8jRUrAOLDs60o8v6YcqsYhCr2BmyRQ3DRzGO6YXQC7RehXcPifIrtFhDeg/sp+7fIlfb+LEMC44UPG9ATUrRyQAMCvMthlAXNHZeIXU3IwJjsBDosIxnQwjXMerj6I6QUAADwBFRWN3fiytBGrdh/BweYeHaIQqPkbn6IhwS7j1jPzccNpQyGLNGw1EKIHOl/ubcAfPtqD+nYvrKZK4vCpDJOHJON3FxZjfF4i/MpPazXokAUrdaRYJpDzn/OHfhchgFEFef8TUNkzGuPwqxqm5afgl+eOwMS8pGN6MLGIEECkFKJA0Nrjxxd7GvDaxkPYV98ZjgcxjoDGcHphGhbPH4XhGS54++h2qySgqqkbD3+4BxvKm8NcVb/K4LKKuHnmMNxw+lC4bNJPBsbQbSPhXOMz7dct39D3uzAaOSznrYDGr2KM45Yz8nHXWcNhk+iABECUENPV/GBrLV76pgr17R5YxF5G+hQN6fFWPHThKFw4bnAE0CcJFD5Fw/Nry7Fi/UGoQTUE9AZuY7ITce/cQpwxIg2c4yfhKdktIjw+9VHHouWLQz8PE8DixYvpm6+u+IEQOuHh+cW4Zlrej2LcjMCrptWDZ1eX4V/b6sA5TN2uMh3SvmnmUNx9TiEsYri7aUSb6/YfxRMrS1HR2B22GgIqgygQXFAyGHfOKcDwdBcCGvs/RVetkgBfQP3Cseilc0M/DxNAUVGR09fTVfr7i0fnLJqRB19A+1FReZHqGPuq3Q14+tN9qGlzh+h23d2cPTIdj186BllJ9gh30yoJONrlwzNfluG9LTVQGYcs9IJ6flVDstOChdPzsHDGEKQ4LREu73+KJIFCUVlZfbulZPjdvXYgTABOpzPlD1dM2nfvOSNS/crJMZ+E/Y+f0MvaJAGHW9149JNSrN7bEOFuDk114onLSzCjIAU+JZyBRuC2bv9RLPn8APbWd0IOsS0a09VSQYYLt5+Zj3ljB8MiDoxK7Q+JlEBlrNFOxSJyzd/ajc/DBPDdny9JK0lPLZVEkqJqJ8Z+08hSoutgjUFROTj0GEAWKMTgrFQZg6ZFB+gkgULVGJZ+VYkX11VEuJt2WcR9547Aoul5wbHCR7FKAjo8Abz6XTVe2VCNth5/mG0xnIdp+Sm4+5xCTB6SrD/Pf0gtCZRAY7xZCyjFcTf9o9n4PEwAXStuSBVlqZRSknq8BzP0sCeg4kBDF7ZWt6G0vhMNHV50+1UwxmGRBCQ5ZOQmOzAqK96MHWSRRrUtxphf7G3A4g/3oLHLZ+YJGONQGMdF4wbjt/OKkBFvi1BJhpEva+zCC2srsGr3ESgaN6EMQPeWbBLF5ZNycPvsAgxKsOFkV3t/6IQFIMhSqXAcAVhEim6fik931uO9rbXYX98Jj6KBACY+ZOSFGdd9dQIgzi5hdFYC5pUMxtmjMpDqtEQEXoCukg40duHB93dhy8E2WGXBfFCvoiE/zYXfzivCWUXp0BiPWA2GV7ShohnPrynHluo2CISYK8pI+uSlOHDv3EJcOC4LAMeJrvqToQERgBEQfVPWhP+3aj9213aYQVVf7CcaMa6/JOMcQ1KduHpqLhZMzkGiXY6YzbJI0eVV8MfP9uHt72sg0N7gTtEYBEpw+aQc/PecAgxOtEfNmhm5ho+312HpV5WobnaHQSuqpqvKeSWD8esLRiIrMdLQDxSdsgCM5MvSryrx3JpyBFQWtrQ1xqFqDAxm4GEmZIzZF1qWomocCmMoGhSPe84pxDnFGdB4eM5ACKKu73x/GH9etR/tHiU8dalqyEmy4/bZBbhkQhZskhBhXAkBrKKAxi4fVnxThbc2H0aPX+0dB/pqGJLiwMPzdVzJrzLwAXaVTkkAhOhMfOqzfXj5m6owL8UwbtlJdpTkJKAwIw6pcRaIlKLHr6KuzYMDDV3Yf6QLLd0+kGClhHFjRWOghODSidm4/7wRSHFa4Q9JexoM3F3XgUc/3ovvD7bCEnJ/PdGjQxF3nTUcpxWkmhF7XwZIAsWOmnYsWXUAG8qbIIZ4SwaudMfsAtw+u8DEtn4SArBIAp5bXYYlnx8wPQvDzx41OB43zByGMwrTkOyUQSmJgJYDGkNjpxcbylvw4bZabD/cDsZ6jWNoIv7RS8dg6tBk3d0MeTZZpPD4Vby8/iBWrK9Cl1cxYwZAD74kgeL8MZm4Y04BCjPiotoXwwH45+bDeG5NOdrcurcE9EbSF4/PwiOXjIbLKg1YFH3SArBKAtbuO4rbX90CDg5KdHeTcT0xctec4UiwS/CHZMZiPYAs6Dr56wNNWLquAjtq2sMT8SqD0yri/vNG4tppeREqyfBydta04y9fHMD6smYQ0mt0jUmR5LTg+hlDcN1pQxBvlyMwIUL099pX34VHP96DjZUtYS6rN6BhRkEK/nLVeKTHWwcEYT0pAVBC4ParuGrpdyhr7IYsUDMJ88C8Itw8cxiUfob4hiHv8Sl4beMhLP2qAt1eNSzrpXGOq6fk4jcXFMFpFSMYYKCln+48ghfXVqDiaDdkMTL4GpUVj/vPG4kzRqRH9fllkcIb0PDs6jKsWH/QZBSgr8iSnES8sHAiBifaTlkIsQRAj/Uji0jx/pYa7DvSZYb4flXDTTOH4eaZw+BXtX7rSUPdyKKAO+cU4NWbp2F0dgK8QdjD0NWvbzqEG//+PcoaumCThTAvy2DGZROz8c6dM3DP3ELE2SQzShYogU0WsP9IF259ZQse/XgP3H41zGkwxpEEit/OK8YfrxgLu0U0VY5VErCrph13vr4VRzt9YfD5QFLMUSkhaPcE8N6WWjOJEtAYxuUm4r/PGo6A2j9Yui8xzuENaBibk4BXb56KK6fkmsgngR4LbK1uw8Llm/DmxkN6kBbCBEOQ8TYJv5w7Au/cPgOXTsgGR2/FnsHwFesP4rqXNmNfSGoz9Dn8iobLJ2Xjb4sm6rWpaq8Qdta0475/bke3TwmraR0oiikASSDYUt2GyqZuU/oUwK1n5MNpFQcMIfUH9f5TC0rw8EWjIAu9yRiLSNHhUfC7D3bjtle3YF+DzsBQRmiMw6toGJrmxJKrxmH59ZMxKiseXkUvlSEEsMkCdtV24LqXN+Oz3Ud05DTkGTh0vX9aQSqWXTcpTOXYJAHfVbTgkY/2AsAJxTv9oZgCIIRgfVmTGWUqGsOIzDicXpgW5iYei0SqG02rJMAmCbBKAiSBhsUDQDCGYAw3nT4Uy66fjNxkh1n7Y5QyriltxNVLN+LJT/ehtScAmxSulhSNIaAynDEyHW/cOh13nz1cRyD7CPPet7bjte+qIYtCRDLEG6L30+OtvepIFvDhtlr8ff1BWEUBA0lRBUAIgSegYldth6l+VMYxszANLot4XNUjCxSSQFHX7sWXexvxj28PYvk3VXh/ay121bbDq+j55dD8MOc6A04bnoo3bp2GC8cOgl9l5gSwSgK8AQ1/W1eBK17cgDc3HQLjiNDrfkWDTRLwq3NH4uUbpyA/zWVGtyIlYIzjkY/3YsW3VbBIkULwKRrG5iRiyZXj4LSI0IK5CVmkeHZ1GTYH45CBoqhekCzS1CPtXlzy3Lfo8ARAiV6xsOz6yTirKD0mlGt4ONsPt2HF+oPYVNmCdnfALF2h0GOK3GQHzhmVgQWTcpCb4ogA5kRBjyXe31KLZ1eXob7Dayb+AT2K1hjDtIJU/Pq8kRiXmxgV57dKAho7ffj9h7vxxd4Gk+EsmMd+7NIxuHpqbkTqE9DV1tvf1+DB93ZBoDq+FVAZSrIT8Not02CVhH6p4X55QZQQtLr96PGpINAhBYdFRHaSHVqMm+pVbBTLvq7Etcs2YeXOenT7FMghKsgiCeAcqGrqxrOry7HghQ1Y+lUlVMbCvAwDL7p6ai7euWMGrpqaC0phCl4U9JLwTRUtWPTSJvxtXYX+eR8j6VM0pLhkPHPtBCyaMQQBVfe0DBX42Cd78XVZU1hAZ/42oOGKSdm4amoufEGVK4sU22va8cbGQwO2CmKqoC6vGqzX1xFNuywizibFVD+yQPHi2go8ubIUiqpXNhtBm6GfNcYBotfK2GQBbe4Anvy0FLf84wccanGHMcJQSYMSbHj68hK8cvNUzChIQUBlJmppkfT88NOf7cM9b21Hu0cJ85QAXZgCJVh80SjcNHOYCT0LlMCnaHj4g92oaXWbSKl5f+hq9965hSjKjDftgSxQvLLhIA61uCMEfjIUXQAwMJ5wtSD2gRkMsogU6/Y34bk1ZXpkSwk4dH3ssIgYnZWACXlJGJxoA2dcB7uCTLBJAr4tb8bC5Zuwdl8jbHL4XjI1eP2Uocn4+41T8OcrxyI72R4s/NJns1US8NnOI7j1lR9Q3+GNEAJjeuT+wAVFuHJKrhkZSwLFoVY3nv5sPziPrFDQGEey04L7zi0EJcSMMRo7fXhj0yEz0XQqFHMEgZIwn0t/CR7hhhECeAKaWTRFic58xjiumZ6H9+86DW/fPgNv3jYNH/736Xj5pimYOyoDjPXi77qu9uLO17diyaoDZhFY6K38KgMIsGBiDt65fQaunZZn1p8Cus7eeqhND5y6fRHMMfT1Q/OLMT0/xfTkrJKAz/ccwarduo3oS35Fw5yijKDt61VFH2+vQ22b+5Rjg6gC4OBwyKI54wnR9aknoEXMElmg+KG6FbtrO0yPJKAy3DxzGJ64rARDUpygFAAHXFYJM4en4sVFk/DMNROQmWA1PRRJoNAYxzOry3DN0k1YU9oIIehNmc8VVEtJThlPXDYGf/7FOMTZegEzmyRg5+F2PPDuTvgVLaq767CIeOSS0Uh1Wk0PBwD+tq4CnUGHI5wX+vvfNGsYbLLQuwq6fPj3roaI1dZfivprxoEEuwSrJICDB91SveSQ9pE4IQQbypuhMJ0JKuPIT3Pittn5UDRmwtV6dkxXJ6rGMK9kEN64dTpOH56mwxAh6mRPXQdue3UL7n5zG6qbeyKMpIH1XDoxC8tvmIxBCTYEDCHIAr7a34QX1lboGwT7UEDV45k75hRADf5GEij2HenEZ7uORLi1xm/G5SRhRkGqeR+REny2+wjcfvWUgrPoAmAcSQ4ZiQ4ZQbsJn6KhutkdMUMUjaG8sRtCSH5gZmEaEh1yTJyIQ5/J2Ul2LLt+Em49M1+HELReCIESgk931uPqpRvx8fa6CJ/diF4n5SXhhYUTkeayhBnnf2w4iK3VrVEZ6lMYFkzKwZicRHP1UELw7pYaeALRGSoKBJdOyIYx/0RKUdbQhX1HuiDRk18F0VUQ53DZJGQn2cMg5r11HWHXEaJXOnd4AuZDEwBD05wnhBMZSZAH5xVh6XWTMCIzDl5FB/gMyLjVHcAv396Bv6+vghwlCvUqGsbmJuLxy0rM+IESAo9fxd/WVYSpGYMY53BZRSyakQfj9SSRorS+Eztr2qMCbwGVYcqwZGQn2fXCMaLf+7vK5lOyAzFsgK7biwfHm36/QAl21XZEzBAj8R5K/XHPDLU0uygD/7xtOh44vygsRywGg6CnPt2Hj3fURfXZvQEN5xRn4JppeaahtIgCNpS3YNuhtqiqyK8yzB6ZjiEpDrMSz68yrNvfFLHKjedMcVowaUiyqboEQrC1us1cuSdDMdcO4xwT8pJMZoqUoqqpJ+j/Bn8WLCd0hsATHEBTl7/fO8D9iga7LOLOswrw9h0zMHdUph7dAqZn9dSn+2L634rGcNPMYRiUYDdXkE/V8OnOIzEZmuSwYNaINJOhIiXYcrA1phoCgCnDks3vBEpQ1dSDNnfgpFdBTAGojKN4cDzSXFbzhbp9Cr6vajUZoK8UAYMTbaabRwHsb+iMGTEfiwyIOi/FgecXTsQNpw+DovYy50iHF69uOBjV/1YZR1aiDReUZJp6XaIUm6taTDilL3EOzChINZknUIKaVjcaO32mTQsljXGMzIyDXRZNVdfm9uNIuzfq+CdCMQWgMY70OCtKchKgMmN7KsHXB5r6FMoCo7LizfytKFDsreuM6jGdKCma7vM/OK8Ic4rSTWjYIlJ8WdqIpi5f1LE1znFWcQYsomAGevXtXtS0eqLOUJUxFKS7kGCXwbgew3T5VNS2eqKPzzgy4m1IdlrMmMivMNS1R7/+RChCAKGCFCjBrGCJN6DnCPbUdaC23ROGko7PTYIjOCsESnCk3YtdtR2QTsE4seA2qNtmF+jucHDso50+lDV2RVVDqsYxNM2JtDgLWIihPNTqjsogxoFkp4xUl8V0NlSN4UiHJ/qKAYfDKiIlKAB9DI6jnb5jpxaPQWG/e+CDvcLRTp/QW7jEMHVYCpIcvTOkze3H1uq2sHrP/HQXhqU5zZWiMIb1ZU0gp5i9CGgMhRku5CTboRljawy1bbEZFGeVkBpnNRnEOUdzly/GbkQOiygEZ7QxBtDaE4h6Ped6zGC458b17Z7ASb9jmABe/HcpNlW1hNXpZyfZUTw43vSxOQc2VbaYOBHngMsiYkZBiondi5Rgx+H2Uw5SAP2FHRYxrETFp8TwOoKrxB6MWIMfwRslgje+M/LHoeMfayM4JYBdFhDqZ3tPoYw/YuVsrGgOC6BkgWJqfoppVEVKsbe+E90+1ZzhjHNMHppsqhxDDbX0+E/aOAH6dle3Xw0bhwBIsEkxf6Ojr+Hs6HdC/RiPTNDrlRl/n0p6NuzJUlMdKK3vRIdHMV9Y4xzjchJhEanuElKgocOLhk4vjPfSOEdOsgMOixRMquuMaz1FAcgixZbqNtS3eyEEcSmrLGBIqjNqlG20UQh1ACiAJIccdYYSBHd2+tUwntvl2GlHjuDuTtL7tyTQfrvdBoUJIC/VjoZOP+raer0GjXHkpjiQYJfBQ2qF6to8pqvGg0CbwyKY4J3CODq9Ck7WDguUoNunYNlXlaa6UxnD0FQn8tN77U3f3zR0eHE06EZy6BFuVpI96iwlRM8JtLoD5nMSAMlOyzEF1u1TQEJY7rKKJ/eS6CMAu8MBb0DBweaesG5WCXbdUzDUkMY46tu9pgriHLBKFDa5V1drjKPbq5yUIdZL3Ame/nQfth9uM1WIqnFcND4LLmv0xJBICX6obtMZRHRPKtlpQV6KI+qKoURvq9bc1btiJIFiUIItuloJosJtPeHQSyyBndC79v2AMaC6uceUL+eAVaRIcVnCDFtzd2+0y6F7Ey6baM5WxnnYNSdKIiXg4Hj8k714c/NhE6MPqAwjB8VhwcTsqFVqBmT+2c76kMJdpgeTcdaoAhAoRcXRbnR6A2b2zmWNxMBMZhGCTo+Clm6/OUFFqgvsZKupI+MAAPXtXoS+okAJEoPBinFNuydgSp0HqxMy4qy9nVMAVBzt7tfMMEpH7vvnDvzj24OQg1XUGuOwSgIevLAYiQ5L1NlpEQWsL2/G9sPtJvbDOTA32AYhGhECbKpqMYWjMY6cZDvS461RI3mBEtS0edDhDYAEBeaw6EjAyUT+QDQBUIKmbh+0sJ3qBPF9PI8ujxKesqQEhZlxpuBEqvf/0e3AsdeBUTy1u64D17+8GSt31psZMaOC4cELizArRk0SJbq9eGFNuYl+qowjL8WBM0emRV0xlBB0eAL4tqzZxLZUxjEx2MklGj8FQrCntgMBVW+xwBiQHm9DerztmIXJx6IIAVACdHiUMEtPAD0hbzKMoMunhEldC7qisqB7S6JAUNnUg1W7j8B6DK/C2C3/5sZDuP6lzSgNKR80UMqH5hfj2ml5MXe+W0SKpV9VmtXWgB6wXTklF2kua9QVI4sUGytbcLC5R4exobvcZ4xIj+lWKoxh88EW066pTFeLLqsYgQifKEWYb0IoenwK/AoLBkB6TU+iQzb1OSVAl1eBonFQAnM3ekl2Agoz47D/SLANASH46xdlGJ7hwsQhyQioGhjrbewkEIKyxm4882UZ/r37iFkFB+g6P94u4ZFLRuOicVkxN9LZZAErd9TjpW+qzFKRgKbvvLlySi78UaBiEhz/rc2HTcapGsPIzDiMy0mIuidApAT1bV7srumAFFJBMXVo8im52lEEoCfZfaoGp1WE8dbJTospeRIs3PUFtF4hBV3RRdPz8Ot3d0ISdCa3dPtwyytbcMusYZhTlIEEu57DrW52Y9XuI/h01xG09vjNjBeHbkyLBsXhyctLMCE3KWrhFKAz/7uKZjz84W4wppefMK6joPefNxKJjsi9Z4BeHPbl3gZsrmwxBa6yXg8r2v0kgeKbsia09PjNoqwEu4zJQ5OjusQnSpECgI7whYbvjHOkxVkhBZcqJUCHW0GHJxC2/PyqhovGZ2F1aSO+2NsIuyxAFCg63AE8ubIUL66tQLxdgl9laOsJwK9qZuEWYNSIclwyPgu/u7AYqS7LMZm/saIFd7+5HZ1exXRV/YqGu84ajjkj06IynxKCLq+C59dUQOMcAohufJPsmD9ucNTkigHqfbyj18NSNI5xuYnITXGc0u7K6AJQNT06JPqcZIwjI94Kh0WE26+aRq+u3YPcFIeZEuNcX6qPXTpG7zF3uB02WQjucBTgDqjoCfYcpZREtCVIc1lw9zmFuHJKrpmhivZ8VlnAl3sb8Zt3d6LDEzCZ7w1oOL9kEP7n7OEIxGCKRaJ4fm05dtW2m/cPaAzXTh+CzHhbVIHLgoCvDhzFrpr2kOyavrtSr+Y4+Z2VkSAJIVA0HsR69I80DqS6LMgI8acDGsOeus6IxIXK9NWy9PpJuHDsIKgaM/v3EEJ6t5tyPbDyBjQIVE94v337DCyaPkTfzhrDD5dFite+q8bdb24Lm/negIYZw1Pw5OUl5q79vmSVBKwva8ZLwY2GgG4LRg2Ox5VTcmIKXNUYXt1QbToFuoflxBkxPKz+UNQVoDKGdk8gJNLlcFpEjBgUj/0NXbp+JwSbK1twy6xhEYMqGkOK04L/vXoC1u5rxDs/1GBPXYduuBkHBYFVoshJtmNGQSouHp+FkuwEs1oiGkkChV/R8PRnB/DKhoP61tegf+8NaJhekIJnrp6AeFv0jXWyQFHT6sbDH+6GX9EgBbdbiQLBL88dEXUvGaDbi8/3NGBDRXOYh3XZxGykOmOryBOlqCAGY5EYOiEEU4cl41/bavUfCgQ7azpQ1dyDYWkuM69qkFE5cO7oTJxVnIGGDi/q2jzoCjZmTY+zYnCiDQl2vXzlWIltqySgptWNhz7cja/3N5mtaTj0ItqzR2XgT1eMRYJdjunBdPoU3P/OzrA6I5+i4aZZwzB7ZHpU5lNC0OlV8Pya8uBuf6JD9Il2XD4x+5SS8eazxfqiviNcAEowOZPitKDLpwQfLoCPttXhgXlFiLZnQ9+1qActmQk2ZCXZQwy7bnSPtTOdEn0Gfr2/Cb//124canHDJvduKVU0hmum5eGh+cWwSDQm830qw2/e3YlNVS1mjOFTNEwZlox7zimM2RLZIlG8sLYce+o6TKEpGsN1pw3BoITo9qK/FLM6uqbVHR5oBcP0GcNTTb0nCRTvbalF5dGeY2LuHL3VbP7gf4p27EZQhop4bnU5bnt1C2rbPCYTVI1BIAQPXFCExy4bDVmkUT0RUehl/ud7GkzmKxpDVpIdT11eAldwE0ZfskgCNle14uX1IfZCYxiTlYBfTMkdsHY3UbkmEILDre6gJxT+3VVTcs06f4ESNHf7sOTz/eCcnzT0HEqE6DWeNa1u3PHaVvx51f6w/QM+RUNanBXPLZyI288siHnOgCRQ9PhU3PfP7Vi5oz4sunZZJfy/X4xDfrCTVl8SKUFLtx9/+GgPPH7NrIwWKcF9545AnE0asD1y0TdoUIKGdi+OdoWXZwRUhslDk3FOcYa5acEqCfj37ga8sK4Cshh5TEl/yChJfHdLDa5auhFr9jXCGtxnwLlubKcOS8Frt0zD2cUZZol6X7KIFEe7fLjjta36zJd7mW8VKf50xVhMz0+JGSdwDjz68R7sq+80Z79P0XDVlFycOSJtQJsBRrUBlACdXgX7jnRhaJoLah8/93/OLsTmqla0ewIQgzvgn11dDkoI7phdAAGRTViPRQYetKeuA8+uLsfafY0gpDdOMHvIzRqG++YWwiGLMW2HTRKwt74Tv3x7B/YfCcGVNA6rTPHHBWNx7ujMqPqbQJ8ESz4/gE921Jv396sMY7ITcM/c2PbiZClsBXi6mcI5VwHdyG2qbInA8xWNYXiGC78+f6TZM5QQXW395fMDuOetbTjcqhvL0DYEYS9K9OVs7Jo80NCF332wC1cv3Ygv9zaENXj1KRpSXRb85apx+P38Yv20ihjRqk0S8GVpI25csRllDV1hhtNpFfGXK8fjwnGDYxpPqyzg9Y16G32jf4TGOBLsEh67dIzpsZ00cTDmomE3D1sBRele96Ya0sU5TxMFik2VLWhzB+C0hO8L9gU3Nte0uvHcmnKzz4IsUnyyox6bK1sxf9xgnDdmEPLTnXBaxaAq0wMkn6KhrtOLHTXt+HJPAzZVtaDLq0TCEhrDWcUZeHBeMYalOWPOeoHqCcJlX1fiL18cgKL2NgLxqwwZ8VYsuXIcTitIjVnxYJMFfLi1Do9/Ugpjb4rxyg/NH4XxuYmn5PUQQsAJ98S3C2FNvCOmZ+GQ7DUMZA4PunkvLJyI88YMinh5A9H86xdleHFdBQRCwvLIisZglQRkJdqRlWRHokMycZiGTh/q2z3o8CgA9IIvY6UYB/oMSrDhzrMKcMXkHIg0uosJ6ELv8Ch4YmUpPthaGzaWNwjqLblyPIoHx8dWW7KAj7fX44H3diKg6s2gOHRc6Z5zCnHP3BGnrPctogCfqn3vuHb5tJCiikgbIAjke65hDofuq7+/tRbnjMqMGJAH/fhfnjsC2Yl2/GnVfh0pFHuxH86BQ61uVDX3mMkbQvTGT0JwE7dBRpW0yypiwaQc3HpmPvKSHfCpWlTmE+gOwN76Tjz4/i790IdgazPO9VU6uygdT11egox4a1TmG2N8sLUWD32w22Q+oAd4C2fkBdsyDIC/r6/S8lDmA1EEIAlktarx3wIgskCxobwZW6pbMWVocoTvy7m+P+DKqbkYm5uI59aUY01pI7zBUF+gBGIIZNCXjBZmWrD0+5LiDFw7LQ+js+LNFgSxXkaiBB9uq8UTK0vR0hMwPR0tuJftxplDcf95I2GJ0kUL6N3T/Np31Xh8ZSm0IJwN6N7WpROz8ND8UcGedyfA4eOQvij55r6fRwjAlpj5va+pvoyAjAD0Wbl0XSXG5yaF6UWDDPy+IN2FZ66ZgB2H2/CvbXX4rqIFDR1evZcbenWd8W+REiTYZRRmxmH2yHTMKUpHXooDjEdHQQ2SRd2/f+qLA3ht4yEA6E3EBFfQby4owlVTc6FqPAIiAWBuvH7myzI8u6YcFAhj/kXjs/DEZTqoNxBds4IbRgJM49/0/S7q1CzKz31A1fhThuENqAxPLyjBlVNzj3t+i+H5tPb4UdnUg8qj3ahv96Lbp4BzwGERkBZnxZBUJ4alOZEZb4Ml2P/nWC6esWNmb10nFv9rD3442Bp+zoyioTDDhScuK8GUYckxu/4avaefWFmKtzYd0ntGkN6JdNnEbDxx6RhIIh2wlmUWSYBP0TY6LO0zyRXvhTEwqgCmjBqS3u5RdzKGDEBf1okOGa/fMg2FGa4TCsMp6W3UZ2S6jBtywDzYh7Hjn7QkCvppfO/8UIMlnx9AmzvQ20+U6xDHeWMGYfHFo5ARZ4vZTMQi6tthf/v+Lqzbf9RM/OuYlYaF04fgofnFRluB477jiZJNFuHxazc7Fy1b0fe7mGHrtNH5d7e5lf81qpL9wT4JL984BUmO6KjjQJMx6w81u/HHf+/Dqt0NEe0rLaKAu84qwH/NygeliJmdskkCdtS049fv7gyLEQybceec4bj77OFgwElXOEQjWaTwq1qlw6WNJxf/vbvv9zERtCcvnbEsxSlvMv42erXd+9b2sIN1fiwyxn9r02Fc+bfvzC2kpq4ONl5ddv0k3DlnOHiMxqvG1td/ba/DjSu+NzutAzBb3z9yyWjcN7cQGucDynzj/pTTx6IxHzjOOWKPXzdr7Kfb6r9u6vbHG46MT9EweWgy/nTFWAxNcw54h3W9nxCwpboNz60px4byZlDa60kZ4Nu8sYPx4LwiZCZEtjAOHSugMTy3uhzLv64E0Gts/SpDWpwFT15egrOLM36UTvF2iwiPX/m33dIxv6/uN+i4yNmjV81ctHJ3/Sst3X4S+vBZiTY8eGExzh2dCXCcUnKCEJj1RKX1nXhlQzX+vesIvIoWFisYsMS9c0fgF5NzABJb5VglAfXtHvz+X3uwprQxvCuiomFMVgL+eMXYYwZop0KyKEDVWB0UnG67YdmhWNcdVwACJXjsmlm/+3hH3eNHu3y9W5M0PeN13phM/NesfIwaHG+epHQihtUw0gIl6PGp2H64He9vqcHafUfR7VPCGGacwjenKB2/OX8kCjPiYh7wSYje6HVDsFylqqk3A2YY7AtKBuGRS8Yg2Sn/KIf+SAIF47xbYZjvWrjs62Nde0LYsSRQPHvznD+8s6VmcXVzb/LFCNedVgmnD0/FvLGDMD43Cakui1kzH8oj42+NcXR6Aqhs6sF3Fc34an8T9jd0mu2Q+8ISuSkO3HXWcFwyPivqcVcGiUEI4dUN1fjrFwfMgBDQhSgQ4PbZBbhjTgEEQn6Uw0FlUQDjrEtV+bWORctXHu/6EwbvRUrw8QMX3fX6puo//XCwzWacEQboLmVA1c8CTouzoiDdhfx0J7IS7Yi3S5CDurjTq6Chw4vqZjeqmnrQ2OmFV9HMk1VD65D8KkOiXcYVk3Nw4+lDMSjBdsxjba2SgKYuHx5fWYpPdtSHYUJ+VU/i/OGi0Ti/ZNCPduaY3SIioGg1AYVf77p++Vcn8pt+Z08all8/e8W31c+t2t1QVNvqNo8hMcgwkqGV1EYIHVpbariToQ+gMv107iSnjPPHDMKiGUMwIjPumM1hCSGwBus8F3+0BwcausJP3VM0TBqahCcuK8HIYCuEgSZj1QY09qnfF7g74aZ/HDzR355U+op3LEna+Pzm33y0ve7WDZUt8UfavUDwxIz+ZMQ414t61WA7+twUB84bPQiXTMhCfrpLP7ThGMbdOHXj798exPNry+Hxa2EdeBnnuGpqLn59XhFctsgOvKdCxnHtlBD4Va0MHE9bKzJeI4880q+bnFIWl2+4v3DLt4dv+Wp/04Kth9uzDzb3oNMTMHUrJfpGO0P5c3DzQAdA3504KMGGCXmJmFOUgclDk80uK9EwnFCSRYqqoz14fGUp1u47ClnsFb7KOBLtMn5zwUhcMTlnQM6nJ0QvJg6imvApqp+AbOGEvGpl0rtk4XNdJzXuKT1VkHjHkqSulQdO21rVeuaeuo6xVU09WUfava5Wd4C6g2XsAiFwWCUkO2XkJjkwYlAcRmclID/NhUSHvvdAr5Q4/v0EQrB6X6Pw+Mq9aGjzwir3Yoqavi+APbWghE/K0wt7T1nbczBO4BEIjhKgnBPyPRXIevkXS0v7wsv9pQERQChJAkVA3WBD6Re27u9rhA2VPWjo6Uam04XT8p1wFWQAGU794p4eoLIH3d09/b7P6EfXCR6PB0V5qWGfe9xu/O+C8Wz6RSN4947GgXgluFxUg1XwkfnLPQMy4M/0M/1MP9NPg/4/gqThk0UGPGcAAAAASUVORK5CYII=';
const TRACK_DRAG='application/x-goodymoog-recording';
const extensions=['wav','mp3','m4a','mp4','aac','webm','ogg','flac','aiff','aif','caf'];
const time=(v:number)=>`${Math.floor(Math.max(0,v)/60)}:${String(Math.floor(Math.max(0,v)%60)).padStart(2,'0')}`;
const size=(n:number)=>n>=1e9?`${(n/1e9).toFixed(2)} GB`:n>=1e6?`${(n/1e6).toFixed(1)} MB`:`${Math.round(n/1e3)} KB`;
const CLOUD_QUOTA=10_000_000_000;
function cloudStorageBytes(rows:Track[]){
  const seen=new Set<string>();let bytes=0;
  for(const row of rows){if(row.purge_done===true||seen.has(row.id))continue;seen.add(row.id);const n=Number(row.byte_count);if(Number.isSafeInteger(n)&&n>=0)bytes+=n;}
  return bytes;
}
function quotaState(bytes:number){return bytes>CLOUD_QUOTA?'Over limit':bytes===CLOUD_QUOTA?'Limit reached':bytes>=CLOUD_QUOTA*.9?'Nearly full':'Cloud storage';}
const date=(s:string)=>{const d=new Date(s);return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;};
const stripDate=(s:string)=>s.replace(/^(?:\d{4}-\d{2}-\d{2}\s*\+\s*|\d{8}_)/,'').trim();
const statuses=['Idea','Demo','WIP','Mix','Master','Final'];
const validVersion=(v:string)=>!v||/^[Vv]\d+(?:\.\d+)*$/.test(v);
const compose=(title:string,version:string,status:string)=>[title.trim(),version.trim(),status].filter(Boolean).join('_');
function splitName(s:string){const parts=stripDate(s).split('_');let status='',version='';if(parts.length>1&&statuses.includes(parts[parts.length-1]))status=parts.pop()!;if(parts.length>1&&parts[parts.length-1]&&validVersion(parts[parts.length-1]))version=parts.pop()!;return {title:parts.join('_'),version,status};}
// R2 SigV4 URLs include their own expiry. Unknown formats get a short cache window.
function exportDeadline(url:string,serverExpiry?:string){
  const now=Date.now();let end=now+30000;
  try{const p=new URL(url).searchParams,stamp=p.get('X-Amz-Date'),seconds=p.get('X-Amz-Expires');
    if(stamp&&seconds&&/^\d{8}T\d{6}Z$/.test(stamp)){
      const time=Date.parse(`${stamp.slice(0,4)}-${stamp.slice(4,6)}-${stamp.slice(6,8)}T${stamp.slice(9,11)}:${stamp.slice(11,13)}:${stamp.slice(13,15)}Z`);
      if(Number.isFinite(time)&&Number.isFinite(Number(seconds)))end=Math.min(now+600000,time+Number(seconds)*1000-15000);
    }
  }catch{}
  if(serverExpiry&&Number.isFinite(Date.parse(serverExpiry)))end=Math.min(end,Date.parse(serverExpiry)-15000);
  return end;
}
function visibleRecordingList(recordings:Track[],view:string,current:string|null,query:string,folderPath:(id:string)=>string){
  return recordings.filter(t=>{
    if(t.purge_done||Boolean(t.trashed_at)!==(view==='trash'))return false;
    const inView=view==='trash'||view==='all'||(view==='favorites'?t.favorite:view==='unfiled'?t.folder_id===null:current?t.folder_id===current:!!query);
    return inView&&(!query||[nameOf(t),t.name,t.notes||'',t.original_filename||'',t.folder_id?folderPath(t.folder_id):'Unfiled'].some(v=>v.toLowerCase().includes(query)));
  }).sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at));
}
function nameOf(t:Track){return `${date(t.recorded_at)}_${stripDate(t.name)||'Untitled'}`;}
function importedDate(name:string,fallback:number){const m=name.match(/^(\d{4})-?(\d{2})-?(\d{2})(?:_|\s*\+)/);if(m){const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));if(date(d.toISOString())===m[1]+m[2]+m[3])return d.toISOString();}return new Date(fallback||Date.now()).toISOString();}
function FolderIcon(){return <svg width="52" height="44" viewBox="0 0 64 52" aria-hidden="true"><path fill="currentColor" d="M3 10Q3 5 9 5h16l8 8h22q6 0 6 6v25q0 5-6 5H9q-6 0-6-5z"/><path fill="white" opacity=".2" d="M3 23q0-5 6-5h46q6 0 6 5v21q0 5-6 5H9q-6 0-6-5z"/></svg>;}
type IconName='ellipsis'|'edit'|'trash'|'play'|'pause'|'star'|'refresh'|'close'|'search'|'settings'|'back';
function Glyph({name,filled=false}:{name:IconName;filled?:boolean}){const paths:Record<IconName,ReactNode>={ellipsis:<><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/></>,edit:<><path d="m14 5 5 5M4 20l4-.8L20 7l-4-4L4.8 15z"/></>,trash:<><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/></>,play:<path d="m8 4 13 8-13 8z" fill="currentColor" stroke="none"/>,pause:<><path d="M9 5v14M15 5v14" strokeWidth="3"/></>,star:<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" fill={filled?'currentColor':'none'}/>,refresh:<><path d="M20 5v5h-5M20 10a8 8 0 1 0 .1 4"/></>,close:<path d="m6 6 12 12M18 6 6 18"/>,search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,settings:<><path d="M3 6h18M3 12h18M3 18h18"/><path d="M8 4v4M15 10v4M10 16v4" strokeWidth="3"/></>,back:<path d="m15 5-7 7 7 7"/>};return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;}
type FolderAction={label:string;run:()=>void;disabled?:boolean;danger?:boolean};
function FolderOptions({name,actions}:{name:string;actions:FolderAction[]}){
  const [position,setPosition]=useState<{left:number;top:number;width:number;maxHeight:number}|null>(null);
  const trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!position)return;
    const dismiss=(e:PointerEvent)=>{if(e.target instanceof Node&&!trigger.current?.contains(e.target)&&!panel.current?.contains(e.target))setPosition(null);};
    const close=()=>setPosition(null);
    const scroll=(e:Event)=>{if(e.target instanceof Node&&panel.current?.contains(e.target))return;close();};
    document.addEventListener('pointerdown',dismiss);window.addEventListener('resize',close);window.addEventListener('scroll',scroll,true);
    panel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true});
    return()=>{document.removeEventListener('pointerdown',dismiss);window.removeEventListener('resize',close);window.removeEventListener('scroll',scroll,true);};
  },[position]);
  function toggle(){if(position){setPosition(null);return;}const r=trigger.current?.getBoundingClientRect();if(!r)return;const width=Math.min(224,window.innerWidth-16),below=window.innerHeight-r.bottom-8,above=r.top-8;const useAbove=below<260&&above>below;const maxHeight=Math.max(40,Math.min(300,useAbove?above:below));setPosition({left:Math.max(8,Math.min(r.right-width,window.innerWidth-width-8)),top:useAbove?Math.max(8,r.top-maxHeight-4):r.bottom+4,width,maxHeight});}
  return <div onKeyDown={e=>{if(e.key==='Escape'&&position){e.preventDefault();e.stopPropagation();setPosition(null);trigger.current?.focus();}}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setPosition(null);}}>
    <button ref={trigger} type="button" className={styles.iconButton} style={{width:40,minWidth:40,minHeight:40}} aria-label={`Options for ${name}`} title="Folder options" aria-expanded={!!position} onClick={toggle}><Glyph name="ellipsis"/></button>
    {position&&<div ref={panel} aria-label={`Actions for ${name}`} role="group" style={{position:'fixed',...position,zIndex:50,overflowY:'auto',background:'var(--panel)',color:'var(--ink)',border:'1px solid var(--line)',borderRadius:10,boxShadow:'0 8px 30px #0003',padding:5,display:'grid',gap:2}}>{actions.map(a=><button key={a.label} type="button" disabled={a.disabled} onClick={()=>{setPosition(null);a.run();}} style={{textAlign:'left',width:'100%',minHeight:40,border:0,whiteSpace:'normal',color:a.danger?'var(--danger)':undefined}}>{a.label}</button>)}</div>}
  </div>;
}
function Modal({title,onClose,busy,error,children}:{title:string;onClose:()=>void;busy:boolean;error:string;children:ReactNode}){const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close();};},[]);return <dialog ref={ref} className={styles.dialog} aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)onClose();}} onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}><div className={styles.dialogBody}><div className={styles.dialogHeader}><h2>{title}</h2><button className={styles.iconButton} aria-label="Close dialog" disabled={busy} onClick={onClose}><Glyph name="close"/></button></div>{children}{error&&<p className={styles.error} role="alert">{error}</p>}</div></dialog>;}
// Keep folder IDs authoritative, including when names are duplicated.
function moveOptions(folders:Folder[]){
  const byID=new Map(folders.map(f=>[f.id,f]));
  const options:{id:string;path:string}[]=[];
  for(const f of folders){
    const names:string[]=[];const seen=new Set<string>();let cursor:string|null=f.id;let valid=true;
    while(cursor!==null){const item=byID.get(cursor);if(!item||item.trashed_at||seen.has(cursor)){valid=false;break;}seen.add(cursor);names.unshift(item.name);cursor=item.parent_id;}
    if(valid)options.push({id:f.id,path:names.join(' / ')});
  }
  const counts=new Map<string,number>();for(const f of options)counts.set(f.path,(counts.get(f.path)||0)+1);
  return options.sort((a,b)=>a.path.localeCompare(b.path)||a.id.localeCompare(b.id)).map(f=>({...f,path:(counts.get(f.path)||0)>1?`${f.path} · ${f.id.slice(0,8)}`:f.path}));
}
function duration(blob:Blob){return new Promise<number>(resolve=>{const u=URL.createObjectURL(blob),a=new Audio();let finished=false;const done=(v:number)=>{if(finished)return;finished=true;clearTimeout(t);a.removeAttribute('src');a.load();URL.revokeObjectURL(u);resolve(Number.isFinite(v)&&v>=0?v:0);};const t=setTimeout(()=>done(0),4000);a.preload='metadata';a.onloadedmetadata=()=>done(a.duration);a.onerror=()=>done(0);a.src=u;});}
const logoutKey='goodymoog.memos.locked';
type ResetReason='logout'|'expired'|'other-tab'|'restore';

function lockedLocally(){
  try{return localStorage.getItem(logoutKey)!==null;}catch{return false;}
}

function retryDelay(value:string|null){
  if(!value)return 60000;
  const ms=/^\d+$/.test(value)?Number(value)*1000:Date.parse(value)-Date.now();
  return Number.isFinite(ms)?Math.max(1000,Math.min(ms,86400000)):60000;
}

function archiveRequest(action:string,fields:Record<string,unknown>,signal:AbortSignal){
  return fetch('/api/memos',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields}),
    signal,keepalive:action==='logout',cache:'no-store',credentials:'same-origin',mode:'same-origin',
    redirect:'error',referrerPolicy:'no-referrer',
  });
}

// Only an unsaved local draft survives a session change. Keep it in this tab's
// memory and render it only after the archive owner has signed in again.
function useDraft(){
  const [pending,setPending]=useState<Pending|null>(null),[title,setTitle]=useState('');
  const [version,setVersion]=useState(''),[songStatus,setSongStatus]=useState('');
  return {pending,setPending,title,setTitle,version,setVersion,songStatus,setSongStatus};
}

export default function Archive(){
  const draft=useDraft();
  const [state,setState]=useState({id:0,check:true,signingOut:false,notice:''});
  const reset=useCallback(async(reason:ResetReason)=>{
    const signingOut=reason==='logout';
    const notice=reason==='expired'?'Your session ended. Sign in again.':'';
    setState(previous=>({id:previous.id+1,check:reason==='restore',signingOut,notice}));
    if(!signingOut)return;
    // Lock all open tabs immediately, even if the server is unreachable.
    try{localStorage.setItem(logoutKey,crypto.randomUUID());}catch{}
    try{const bc=new BroadcastChannel(logoutKey);bc.postMessage('lock');bc.close();}catch{}
    let warning='';
    try{
      const response=await archiveRequest('logout',{},AbortSignal.timeout(12000));
      if(!response.ok)throw new Error();
    }catch{
      warning='This tab is locked. Server sign-out could not be confirmed. Clear site data on a shared device.';
    }
    setState(previous=>({...previous,signingOut:false,notice:warning}));
  },[]);
  return <ArchiveSession key={state.id} {...state} reset={reset} draft={draft}/>;
}

function ArchiveSession({check,signingOut,notice,reset,draft}:{
  check:boolean;signingOut:boolean;notice:string;reset:(reason:ResetReason)=>Promise<void>;draft:ReturnType<typeof useDraft>;
}){
  const [data,setData]=useState<Data|null>(null),[initial,setInitial]=useState(check),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const [current,setCurrent]=useState<string|null>(null),[view,setView]=useState<'projects'|'all'|'unfiled'|'trash'|'favorites'>('projects'),[search,setSearch]=useState('');
  const [dragging,setDragging]=useState(false),[dropFolder,setDropFolder]=useState<string|null>(null),[settingsOpen,setSettingsOpen]=useState(false);
  const [newFolder,setNewFolder]=useState(false),[folderName,setFolderName]=useState(''),[color,setColor]=useState(palette[0]);
  const [editing,setEditing]=useState<Track|null>(null),[editName,setEditName]=useState(''),[editFolder,setEditFolder]=useState<string|null>(null),[editNotes,setEditNotes]=useState(''),[editVersion,setEditVersion]=useState(''),[editStatus,setEditStatus]=useState('');
  const [folderEdit,setFolderEdit]=useState<Folder|null>(null),[editParent,setEditParent]=useState<string|null>(null),[folderDelete,setFolderDelete]=useState<Folder|null>(null);
  const {pending,setPending,title,setTitle,version,setVersion,songStatus,setSongStatus}=draft;
  const [status,setStatus]=useState('');
  const [recording,setRecording]=useState(false),[elapsed,setElapsed]=useState(0),[channels,setChannels]=useState('1'),[capture,setCapture]=useState('');
  const [emptyConfirm,setEmptyConfirm]=useState(false);
  const [dismissedState,setDismissedState]=useState<{key:string|null;ids:string[]}>({key:null,ids:[]});
  const ownerKey=dismissalKey(data);
  const savedDismissals=useMemo(()=>{
    if(ownerKey)try{
      const stored:unknown=JSON.parse(localStorage.getItem(ownerKey)||'[]');
      if(Array.isArray(stored))return stored.filter((v):v is string=>typeof v==='string');
    }catch{}
    return [];
  },[ownerKey]);
  const dismissed=dismissedState.key===ownerKey?dismissedState.ids:savedDismissals;
  const deletedFolders=recoverableFolders(data?.folders||[],dismissed);
  function dismissFolders(folders:Folder[]){
    if(!ownerKey){setError('Folder dismissal requires a verified archive owner. Refresh and try again.');return false;}
    const next=[...new Set([...dismissed,...folders.filter(f=>f.trashed_at).map(tombstoneKey)])];
    try{localStorage.setItem(ownerKey,JSON.stringify(next));}catch{setError('Could not save the folder dismissal in this browser. Folder entries were not removed.');return false;}
    setDismissedState({key:ownerKey,ids:next});return true;
  }
  useEffect(()=>{const oldTitle=document.title;document.title='Harmonics';const icon=document.createElement('link');icon.rel='icon';icon.href=ATLAS_ICON;document.head.appendChild(icon);return()=>{if(document.title==='Harmonics')document.title=oldTitle;icon.remove();};},[]);
  useEffect(()=>{const close=(e:MouseEvent)=>{document.querySelectorAll<HTMLDetailsElement>('.gm-archive details.h-menu[open]').forEach(d=>{if(e.target instanceof Node&&!d.contains(e.target))d.open=false;});};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')document.querySelectorAll<HTMLDetailsElement>('.gm-archive details.h-menu[open]').forEach(d=>{d.open=false;d.querySelector('summary')?.focus();});};document.addEventListener('click',close);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('click',close);document.removeEventListener('keydown',escape);};},[]);

  const [moving,setMoving]=useState<Track|null>(null),[moveDestination,setMoveDestination]=useState<string|null>(null);
  const storageBytes=useMemo(()=>data?cloudStorageBytes(data.recordings):0,[data]);
  const destinations=useMemo(()=>moveOptions(data?.folders||[]),[data?.folders]);
  const internalDrag=useRef<Track|null>(null);
  const exportLinks=useRef(new Map<string,{url:string;until:number}>());
  const exportLoading=useRef(new Map<string,Promise<string>>());
  const [active,setActive]=useState<Track|null>(null),[playing,setPlaying]=useState(false),[position,setPosition]=useState(0),[total,setTotal]=useState(0);
  const audio=useRef<HTMLAudioElement|null>(null),rec=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),started=useRef(0),fileInput=useRef<HTMLInputElement|null>(null),playGeneration=useRef(0),importDestination=useRef<string|null>(null);
  const playbackUntil=useRef(0);
  const shell=useRef<HTMLElement|null>(null);
  const controller=useRef<AbortController|null>(null);
  const deadline=useRef(Infinity),expiryTimer=useRef<number|undefined>(undefined);
  const nextPoll=useRef(0);
  const downloads=useRef(new Set<string>());

  const lock=useCallback((reason:ResetReason)=>{
    const session=controller.current;
    if(!session||session.signal.aborted)return;
    session.abort();
    void reset(reason);
  },[reset]);

  const api=useCallback(async(action:string,fields:Record<string,unknown>={})=>{
    const signal=controller.current!.signal;
    signal.throwIfAborted();
    const start=Date.now();
    const response=await archiveRequest(action,fields,signal);
    signal.throwIfAborted();
    const status=response.status;
    if(status===429){
      const delay=retryDelay(response.headers.get('Retry-After'));
      nextPoll.current=start+delay;
      throw Object.assign(new Error(`Too many requests. Try again in ${Math.ceil(delay/1000)} seconds.`),{status});
    }
    if((status===401||status===403)&&action!=='login'&&deadline.current!==Infinity){
      lock('expired');
      signal.throwIfAborted();
    }
    if(!response.ok){
      const message=await response.json().then(j=>j?.error).catch(()=>null);
      throw Object.assign(new Error(typeof message==='string'?message:'Archive request failed.'),{status});
    }
    const result=await response.json();
    signal.throwIfAborted();
    if(action==='login'||action==='list_v3'){
      // The server supplies the remaining lifetime. Polling must not extend it.
      const ttl=response.headers.get('X-Archive-Session-TTL');
      const seconds=ttl!==null&&/^\d+$/.test(ttl)?Math.min(Number(ttl),3600):3600;
      deadline.current=Math.min(deadline.current,start+seconds*1000);
      window.clearTimeout(expiryTimer.current);
      const remaining=deadline.current-Date.now();
      if(remaining<=0){lock('expired');signal.throwIfAborted();}
      expiryTimer.current=window.setTimeout(()=>lock('expired'),remaining);
    }
    return result;
  },[lock]);

  useEffect(()=>{
    const session=new AbortController();
    controller.current=session;
    const {signal}=session;
    const root=shell.current,player=audio.current,links=exportLinks.current,loading=exportLoading.current,urls=downloads.current;
    const cleanup=()=>{
      window.clearTimeout(expiryTimer.current);
      playGeneration.current++;
      player?.pause();player?.removeAttribute('src');player?.load();
      // MediaRecorder.onstop will finish an in-progress draft, including the final chunk.
      if(rec.current&&rec.current.state!=='inactive')rec.current.stop();
      stream.current?.getTracks().forEach(track=>track.stop());
      links.clear();loading.clear();
      urls.forEach(url=>URL.revokeObjectURL(url));urls.clear();
      internalDrag.current=null;
    };
    signal.addEventListener('abort',cleanup,{once:true});
    const checkTime=()=>{if(Date.now()>=deadline.current)lock('expired');};
    const hide=()=>{
      // Keep the stored history snapshot blank until the new owner check succeeds.
      if(root)root.style.visibility='hidden';
      session.abort();
    };
    const restore=(event:PageTransitionEvent)=>{if(event.persisted){hide();void reset('restore');}};
    const otherTab=()=>lock('other-tab');
    const storage=(event:StorageEvent)=>{if(event.key===logoutKey&&event.newValue)otherTab();};
    let bc:BroadcastChannel|undefined;
    try{bc=new BroadcastChannel(logoutKey);bc.onmessage=otherTab;}catch{}
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',restore);
    window.addEventListener('storage',storage);
    window.addEventListener('focus',checkTime);
    document.addEventListener('visibilitychange',checkTime);
    if(check){
      const open=async()=>{
        try{
          if(!lockedLocally())setData(await api('list_v3'));
        }catch(e){
          if(!signal.aborted&&(e as {status?:number}).status!==401)setError(e instanceof Error?e.message:'Unable to open the archive.');
        }finally{if(!signal.aborted)setInitial(false);}
      };
      void open();
    }
    return()=>{
      session.abort();bc?.close();
      window.removeEventListener('pagehide',hide);
      window.removeEventListener('pageshow',restore);
      window.removeEventListener('storage',storage);
      window.removeEventListener('focus',checkTime);
      document.removeEventListener('visibilitychange',checkTime);
    };
  },[api,check,lock,reset]);

  function saveDownload(blob:Blob,name:string){
    const signal=controller.current!.signal;
    signal.throwIfAborted();
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    downloads.current.add(url);
    a.href=url;a.download=name;a.click();
    window.setTimeout(()=>{if(downloads.current.delete(url))URL.revokeObjectURL(url);},30000);
  }
  function exportMime(t:Track){return ({wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4',mp4:'audio/mp4',aac:'audio/aac',webm:'audio/webm',ogg:'audio/ogg',flac:'audio/flac',aiff:'audio/aiff',aif:'audio/aiff',caf:'audio/x-caf'} as Record<string,string>)[t.extension]||'application/octet-stream';}
  function exportName(t:Track){return nameOf(t).replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').slice(0,100)+'.'+t.extension;}
  async function exportLink(t:Track){const old=exportLinks.current.get(t.id);if(old&&old.until>Date.now())return old.url;const existing=exportLoading.current.get(t.id);if(existing)return existing;const task=api('export_audio',{id:t.id}).then(r=>{exportLinks.current.set(t.id,{url:r.url,until:exportDeadline(r.url,r.expires_at)});return r.url as string;}).finally(()=>exportLoading.current.delete(t.id));exportLoading.current.set(t.id,task);return task;}
  async function downloadTrack(t:Track){
    try{
      const signal=controller.current!.signal;
      const get=async()=>fetch(await exportLink(t),{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
      let res=await get();
      if(res.status===401||res.status===403){exportLinks.current.delete(t.id);res=await get();}
      if(!res.ok)throw new Error('Audio download failed.');
      saveDownload(await res.blob(),exportName(t));
    }catch(e){fail(e);}
  }
  async function restoreTrack(t:Track){
    // Read current folders before restoring, rather than relying on a stale screen snapshot.
    if(busy||recording)return;setBusy(true);setError('');
    try{const latest:Data=await api('list_v3');setData(latest);const row=latest.recordings.find(x=>x.id===t.id);
      if(!row||!row.trashed_at||row.purged_at||row.purge_done)throw new Error('This recording is no longer restorable.');
      const target=moveOptions(latest.folders).some(f=>f.id===row.folder_id)?row.folder_id:null;
      await api('edit_recording_v3',{id:row.id,revision:row.revision,name:row.name,folder_id:target,trashed:false,favorite:row.favorite,notes:row.notes});
      await refresh();setStatus(row.folder_id&&!target?'Restored to Unfiled because the original folder is unavailable.':'Recording restored.');
    }catch(e){fail(e);}finally{setBusy(false);}
  }
  async function emptyTrash(){if(!data||busy||recording)return;const items=data.recordings.filter(t=>t.trashed_at&&!t.purge_done);setBusy(true);setError('');let failed=0;try{for(const t of items){try{await api('purge_recording',{id:t.id,revision:t.revision});}catch(e){if(controller.current?.signal.aborted||(e as {status?:number}).status===429)throw e;failed++;}}await refresh();if(failed)setError(`${failed} recording(s) could not be permanently deleted. Retry Empty Trash.`);else{if(deletedFolders.length&&!dismissFolders(deletedFolders))return;setEmptyConfirm(false);setStatus(deletedFolders.length?'Folder entries removed in this browser. Cloud folder tombstones are retained.':'Recording Trash emptied.');}}catch(e){fail(e);}finally{setBusy(false);}}
  function fail(e:unknown){if(!controller.current?.signal.aborted)setError(e instanceof Error?e.message:'Something went wrong.');}
  async function refresh(){const d:Data=await api('list_v3');setData(d);}
  async function refreshNow(){if(busy||recording)return;setBusy(true);setError('');try{await refresh();setStatus('Refreshed · '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}));}catch(e){fail(e);}finally{setBusy(false);}}

  const canPoll=!!data&&!busy&&!recording&&!editing&&!folderEdit&&!folderDelete&&!newFolder&&!pending&&!emptyConfirm;
  useEffect(()=>{
    if(!canPoll)return;
    let alive=true,running=false;
    const poll=()=>{
      if(document.hidden||running||Date.now()<nextPoll.current)return;
      running=true;
      void api('list_v3').then(d=>{if(alive)setData(d);}).catch(e=>{
        if(alive&&e.status===429)setError(e.message);
      }).finally(()=>{running=false;});
    };
    const timer=setInterval(poll,6000);
    window.addEventListener('focus',poll);document.addEventListener('visibilitychange',poll);
    return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',poll);document.removeEventListener('visibilitychange',poll);};
  },[api,canPoll]);
  if(data&&current&&!data.folders.some(f=>f.id===current&&!f.trashed_at)){setCurrent(null);setView('projects');}
  useEffect(()=>{if(active&&data&&!data.recordings.some(t=>t.id===active.id&&!t.trashed_at&&!t.purged_at))stopPlayback();},[data,active]);
  useEffect(()=>{if(!recording)return;const t=setInterval(()=>setElapsed((Date.now()-started.current)/1000),200);return()=>clearInterval(t);},[recording]);
  useEffect(()=>{if(!pending&&!recording)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[pending,recording]);
  async function login(e:FormEvent){
    e.preventDefault();
    if(busy||signingOut)return;
    setBusy(true);setError('');
    try{
      await api('login',{email,password});
      try{localStorage.removeItem(logoutKey);}catch{}
      setEmail('');await refresh();
    }catch(e){fail(e);}finally{setPassword('');setBusy(false);}
  }
  function stopPlayback(){playGeneration.current++;const a=audio.current;if(a){a.pause();a.removeAttribute('src');a.load();}setActive(null);setPlaying(false);setPosition(0);setTotal(0);}
  async function play(t:Track, resumeAt?:number){
    setError('');
    const a=audio.current;
    if(!a)return;
    const same=active?.id===t.id && !!a.getAttribute('src');
    if(same && resumeAt===undefined && !a.paused){a.pause();return;}
    if(same && resumeAt===undefined && !a.error && Date.now()<playbackUntil.current){
      try{await a.play();}catch(e){fail(e);}
      return;
    }
    // Issue a fresh owner-authorized link after a long pause or an expired range request.
    const at=resumeAt??(same&&!a.ended?a.currentTime:0);
    const generation=++playGeneration.current;
    a.pause();a.removeAttribute('src');a.load();
    setActive(t);setPosition(at);setTotal(t.duration_seconds);
    try{
      const r=await api('play',{id:t.id});
      if(generation!==playGeneration.current)return;
      playbackUntil.current=exportDeadline(r.url,r.expires_at);
      a.src=r.url;
      if(at>0)a.currentTime=at;
      await a.play();
    }catch(e){if(generation===playGeneration.current){fail(e);setPlaying(false);}}
  }
  function playbackError(){
    const a=audio.current;
    if(!a?.getAttribute('src'))return;
    if(active&&playing&&Date.now()>=playbackUntil.current){
      void play(active,position);
      return;
    }
    setPlaying(false);setError('Playback stopped. Press Play to try again.');
  }
  const folderPath=useCallback((id:string)=>{const names:string[]=[];const seen=new Set<string>();let cursor:string|null=id;while(cursor&&!seen.has(cursor)){seen.add(cursor);const f:Folder|undefined=data?.folders.find(x=>x.id===cursor);if(!f)break;names.unshift(f.name);cursor=f.parent_id;}return names.join(' / ');},[data?.folders]);
  async function editTrack(t:Track,name:string,folder_id:string|null,trashed:boolean,favorite=t.favorite,notes=t.notes){if(busy||recording)return;setBusy(true);setError('');try{await api('edit_recording_v3',{id:t.id,revision:t.revision,name,folder_id,trashed,favorite,notes});if(trashed&&active?.id===t.id)stopPlayback();setEditing(null);await refresh();return true;}catch(e){fail(e);if((e as {status?:number})?.status===409){setEditing(null);try{await refresh();}catch{}}return false;}finally{setBusy(false);}}
  function descendants(id:string){const ids=new Set([id]);let changed=true;while(changed){changed=false;for(const f of data?.folders||[])if(f.parent_id&&ids.has(f.parent_id)&&!ids.has(f.id)){ids.add(f.id);changed=true;}}return ids;}
  function emptyLeaf(f:Folder){return !!data&&!data.folders.some(x=>x.parent_id===f.id&&!x.trashed_at)&&!data.recordings.some(t=>t.folder_id===f.id);}
  async function saveFolder(f:Folder,name:string,parent_id:string|null,color_hex:string,trashed:boolean,recursive=false,trash_contents=false){if(busy||recording)return;setBusy(true);setError('');try{await api('edit_folder_v3',{id:f.id,revision:f.revision,name,parent_id,color_hex,trashed,recursive,trash_contents});setFolderEdit(null);setFolderDelete(null);if(trashed&&current&&descendants(f.id).has(current))navigate('projects');await refresh();}catch(e){fail(e);if((e as {status?:number})?.status===409){setFolderEdit(null);try{await refresh();}catch{}}}finally{setBusy(false);}}
  function beginFolderEdit(f:Folder){setFolderEdit(f);setFolderName(f.name);setColor(f.color_hex||palette[0]);setEditParent(f.parent_id);setNewFolder(false);setFolderDelete(null);setEditing(null);setError('');}
  function beginFolderDelete(f:Folder){setError('');setFolderDelete(f);setFolderEdit(null);setNewFolder(false);setEditing(null);}
  function chooseAudio(folder:string|null){importDestination.current=folder;fileInput.current?.click();}
  function beginNewFolder(parent:string|null){navigate('projects',parent);setNewFolder(true);setFolderName('');setError('');}
  function folderActions(f:Folder,includeOpen:boolean):FolderAction[]{const locked=busy||recording;return [
    ...(includeOpen?[{label:'Open',run:()=>navigate('projects',f.id)}]:[]),
    {label:'Edit folder (name, color, move)…',run:()=>beginFolderEdit(f),disabled:locked},
    {label:'New subfolder…',run:()=>beginNewFolder(f.id),disabled:locked},
    {label:'Import audio…',run:()=>chooseAudio(f.id),disabled:locked||!!pending},
    {label:'Move folder to Trash…',run:()=>beginFolderDelete(f),disabled:locked,danger:true},
  ];}
  function logout(){
    if(recording||busy)return;
    if(pending&&!confirm('An unsaved recording will stay locked in this tab. Sign in again here to recover it. Closing or reloading this tab will discard it. Sign out?'))return;
    lock('logout');
  }
  function navigate(v:typeof view,id:string|null=null){if(document.activeElement instanceof HTMLInputElement&&document.activeElement.getAttribute('aria-label')==='Search recordings')document.activeElement.blur();setView(v);setCurrent(id);setSearch('');setNewFolder(false);setFolderEdit(null);setFolderDelete(null);setEditing(null);}
  async function createFolder(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{await api('folder_v3',{id:crypto.randomUUID(),parent_id:current,name:folderName,color_hex:color});setFolderName('');setNewFolder(false);await refresh();}catch(e){fail(e);}finally{setBusy(false);}}
  async function importFile(f:File,folderId:string|null){if(pending||recording||busy){setError('Save or download your current recording first.');return;}const ext=f.name.split('.').pop()?.toLowerCase()||'';if(!extensions.includes(ext)||f.size>MAX||!f.size){setError('Choose a supported audio file up to 50 MB.');return;}setBusy(true);setError('');try{const seconds=await duration(f);controller.current!.signal.throwIfAborted();setPending({blob:f,id:crypto.randomUUID(),extension:ext,original_filename:f.name,recorded_at:importedDate(f.name,f.lastModified),folder_id:folderId,duration_seconds:seconds});const n=splitName(f.name.replace(/\.[^.]+$/,''));setTitle(n.title);setVersion(n.version);setSongStatus(n.status);}catch(e){fail(e);}finally{setBusy(false);}}
  async function startRecording(){if(recording||pending||busy)return;stopPlayback();setError('');setBusy(true);let s:MediaStream|null=null;try{
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw new Error('This browser does not support microphone recording.');
    s=await navigator.mediaDevices.getUserMedia({audio:{channelCount:{ideal:Number(channels)},echoCancellation:false,noiseSuppression:false,autoGainControl:false}});controller.current!.signal.throwIfAborted();stream.current=s;
    const candidates=['audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'];const mime=candidates.find(m=>MediaRecorder.isTypeSupported(m));
    const r=new MediaRecorder(s,{...(mime?{mimeType:mime}:{}),audioBitsPerSecond:Number(channels)===2?256000:128000});rec.current=r;
    const settings=s.getAudioTracks()[0]?.getSettings();setCapture(`${settings?.channelCount?`${settings.channelCount} ch`:'Channels unreported'}${settings?.sampleRate?` · ${settings.sampleRate/1000} kHz input`:''}`);
    const chunks:Blob[]=[];const when=new Date().toISOString(),target=view==='projects'?current:null;let bytes=0;
    r.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>=STOP_AT&&r.state!=='inactive'){setStatus('Recording stopped near upload limit. Save or download your original.');r.stop();}}};
    r.onerror=()=>{setError('Microphone recording was interrupted.');if(r.state!=='inactive')r.stop();else{s?.getTracks().forEach(t=>t.stop());setRecording(false);}};
    r.onstop=()=>{s?.getTracks().forEach(t=>t.stop());stream.current=null;rec.current=null;setRecording(false);const type=r.mimeType||chunks[0]?.type||'';const ext=type.includes('mp4')?'m4a':type.includes('webm')?'webm':type.includes('ogg')?'ogg':'';const blob=new Blob(chunks,{type});if(!blob.size){setError('No audio was captured.');return;}setPending({blob,id:crypto.randomUUID(),extension:ext||'bin',original_filename:`Recording.${ext||'bin'}`,recorded_at:when,folder_id:target,duration_seconds:(Date.now()-started.current)/1000});setTitle('Recording');setVersion('');setSongStatus('');if(!ext||blob.size>MAX)setError('This recording cannot be uploaded in the pilot. Download it to keep the original.');};
    started.current=Date.now();setElapsed(0);r.start(1000);setRecording(true);
  }catch(e){s?.getTracks().forEach(t=>t.stop());stream.current=null;fail(e);}finally{setBusy(false);}}
  async function save(){if(!pending||busy)return;if(!title.trim()||!validVersion(version)||compose(title,version,songStatus).length>512){setError('Enter a song title and an optional version such as V2.');return;}if(pending.blob.size>MAX||!extensions.includes(pending.extension)){setError('Download this recording instead; unsupported format or larger than 50 MB.');return;}
    setBusy(true);setError('');try{setStatus('Preparing audio…');const hash=pending.sha256||Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await pending.blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');controller.current!.signal.throwIfAborted();setPending(p=>p?{...p,sha256:hash}:p);
      const meta={id:pending.id,folder_id:pending.folder_id,extension:pending.extension,original_filename:pending.original_filename,recorded_at:pending.recorded_at,duration_seconds:pending.duration_seconds,byte_count:pending.blob.size,sha256:hash,name:compose(title,version,songStatus)};
      const prepared=await api('prepare',meta);if(!prepared.complete){setStatus('Uploading original…');const r=await fetch(prepared.url,{method:'PUT',signal:controller.current!.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers:prepared.headers,body:pending.blob});if(!r.ok&&r.status!==412)throw new Error(`Upload failed (${r.status}). Your recording is still here.`);setStatus('Verifying audio…');await api('finish',meta);}
      controller.current!.signal.throwIfAborted();setPending(null);setTitle('');await refresh();setStatus('Saved to your archive.');
    }catch(e){fail(e);setStatus('Not saved. Retry or download the original.');}finally{setBusy(false);}}
  function download(){if(pending)saveDownload(pending.blob,`${date(pending.recorded_at)}_${compose(title.trim()||'Recording',version,songStatus).replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').slice(0,90)}.${pending.extension}`);}
  const children=data?.folders.filter(f=>!f.trashed_at&&f.parent_id===current)||[];const selected=data?.folders.find(f=>f.id===current&&!f.trashed_at);const query=search.trim().toLowerCase();
  const tracks=useMemo(()=>visibleRecordingList(data?.recordings||[],view,current,query,folderPath),[data,view,current,query,folderPath]);
  function totals(id:string){return folderTotals(data||{folders:[],recordings:[]},id);}
  const summaryTracks=view==='projects'&&!query&&!current?(data?.recordings||[]).filter(t=>!t.trashed_at&&!t.purge_done):tracks;
  const projectTotals=view==='projects'&&current&&!query?totals(current):null;
  const visibleTracks=view==='projects'&&!query&&!current?[]:tracks;
  function handleDrop(files:FileList,folder:string|null){if(files.length>1){setError('Import one file at a time in this version.');return;}if(files[0])void importFile(files[0],folder);}
  function finishDrag(){internalDrag.current=null;setDropFolder(null);setDragging(false);}
  function startTrackDrag(e:DragEvent<HTMLElement>,t:Track){
    if(busy||recording||t.trashed_at){e.preventDefault();return;}
    internalDrag.current=t;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData(TRACK_DRAG,t.id);e.dataTransfer.setData('text/plain',`goodymoog-recording:${t.id}`);
  }
  function startExportDrag(e:DragEvent<HTMLElement>,t:Track){
    e.stopPropagation();finishDrag();const item=exportLinks.current.get(t.id);
    if(!item||item.until<Date.now()){e.preventDefault();void exportLink(t).then(()=>setStatus('Audio ready. Drag again.')).catch(fail);return;}
    e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('DownloadURL',`${exportMime(t)}:${exportName(t)}:${item.url}`);
  }
  function isTrackDrag(e:DragEvent<HTMLElement>){return !!internalDrag.current&&(e.dataTransfer.types.includes(TRACK_DRAG)||e.dataTransfer.types.includes('text/plain'));}
  function folderDragOver(e:DragEvent<HTMLElement>,id:string){
    const internal=isTrackDrag(e);
    if(busy||recording||view==='trash'||(internal&&!internalDrag.current)||(!internal&&!e.dataTransfer.types.includes('Files')))return;
    e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect=internal?'move':'copy';setDropFolder(id);
  }
  async function moveDroppedTrack(t:Track,folder:string|null){
    if(!data||busy||recording||t.trashed_at||t.folder_id===folder)return false;
    if(folder!==null&&!moveOptions(data.folders).some(f=>f.id===folder)){setError('Destination folder is unavailable. Refresh and try again.');return false;}
    const latest=data.recordings.find(x=>x.id===t.id&&!x.trashed_at&&!x.purge_done);
    if(!latest||latest.revision!==t.revision){setError('Recording changed. Close Move, refresh the library, and choose the destination again.');return false;}
    setStatus('Moving recording…');
    const ok=await editTrack(t,t.name,folder,false,t.favorite,t.notes);
    setStatus(ok?`Moved to ${folder?folderPath(folder):'Unfiled'}`:'Move not confirmed. Check the library and try again if needed.');return !!ok;
  }
  function folderDrop(e:DragEvent<HTMLElement>,folder:string|null){
    e.preventDefault();e.stopPropagation();const source=internalDrag.current;
    const isInternal=isTrackDrag(e);
    const id=isInternal?(e.dataTransfer.getData(TRACK_DRAG)||e.dataTransfer.getData('text/plain').replace(/^goodymoog-recording:/,'')):'';
    finishDrag();if(busy||recording||view==='trash')return;
    if(isInternal){if(source&&source.id===id)void moveDroppedTrack(source,folder);else setError('Drag could not be identified. Use Move instead.');return;}
    if(e.dataTransfer.types.includes('Files'))handleDrop(e.dataTransfer.files,folder);
  }
  const pendingBox=pending&&<section className={styles.pending}><strong>Unsaved recording</strong><small>{size(pending.blob.size)} · {pending.extension.toUpperCase()} · {data?.folders.find(f=>f.id===pending.folder_id)?.name||'Unfiled'}</small><div className={styles.form}><label>Song title<input aria-label="Song title" value={title} onChange={e=>setTitle(e.target.value)} disabled={busy}/></label><label>Version (optional)<input placeholder="V2" value={version} onChange={e=>setVersion(e.target.value)} disabled={busy}/></label><label>Status (optional)<select value={songStatus} onChange={e=>setSongStatus(e.target.value)} disabled={busy}><option value="">None</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><small className={styles.namePreview}>{date(pending.recorded_at)}_{compose(title,version,songStatus)}</small></div><div className={styles.actions}>{data&&<button className={styles.primary} onClick={save} disabled={busy}>Save recording</button>}<button onClick={download} disabled={busy}>Download original</button><button onClick={()=>{if(confirm('Discard this unsaved recording?')){setPending(null);setStatus('');}}} disabled={busy}>Discard</button></div></section>;
  return <main ref={shell} className={`gm-archive ${styles.shell}`}><style>{`
.gm-archive .h-brand{display:block;margin-bottom:12px}
.gm-archive .h-storage{display:flex;flex-direction:column;align-items:stretch;gap:5px;min-width:124px;white-space:nowrap;text-align:center;flex-shrink:0}
.gm-archive .h-storage small{white-space:nowrap;font-variant-numeric:tabular-nums;font-size:12px}
.gm-archive .h-storage progress{width:100%;height:6px;border:0;border-radius:9px;overflow:hidden;appearance:none;background:var(--line);accent-color:var(--blue)}
.gm-archive .h-storage progress::-webkit-progress-bar{background:var(--line);border-radius:9px}.gm-archive .h-storage progress::-webkit-progress-value{background:var(--blue);border-radius:9px}.gm-archive .h-storage progress::-moz-progress-bar{background:var(--blue)}
.gm-archive .h-cloud-controls{gap:12px;align-items:center}
.gm-archive .h-menu{position:relative}.gm-archive .h-menu summary{list-style:none;cursor:pointer;user-select:none;white-space:nowrap;min-height:40px;display:flex;align-items:center;justify-content:center;gap:5px;padding:4px 8px;border-radius:7px;color:var(--ink)}.gm-archive .h-menu summary::-webkit-details-marker{display:none}.gm-archive .h-menu summary::marker{content:''}.gm-archive .h-menu summary:hover{background:var(--hover)}.gm-archive .h-menu summary:focus-visible{outline:2px solid var(--blue)}
.gm-archive .h-menu[open]{z-index:12}.gm-archive .h-menu-panel{position:absolute;right:0;top:100%;min-width:175px;max-width:calc(100vw - 32px);padding:6px;display:grid;gap:3px;border:1px solid var(--line);background:var(--panel);border-radius:10px;box-shadow:0 8px 24px #0004;z-index:20}.gm-archive .h-menu-panel button{display:flex;align-items:center;gap:6px;min-height:40px;white-space:normal;text-align:left;justify-content:flex-start;color:var(--ink);border:0;background:transparent}.gm-archive .h-menu-panel button:hover{background:var(--hover)}.gm-archive .h-menu-panel .h-danger{color:var(--danger)}
.gm-archive .h-folder-menu summary{font-size:24px;line-height:1;min-width:40px;padding:0;letter-spacing:1px}.gm-archive div:has(>div>.h-folder-menu[open]){z-index:15}
.gm-archive .h-player{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr);gap:8px;align-items:center}.gm-archive .h-playing-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gm-archive .h-scrubber{display:flex;align-items:center;gap:8px;min-width:0}.gm-archive .h-scrubber input{min-width:0;flex:1;width:100%}.gm-archive .h-scrubber small{flex:0 0 auto;white-space:nowrap}.gm-archive .h-player-actions{display:flex;justify-content:flex-end;gap:4px}
@media(max-width:760px){.gm-archive .h-nav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px}.gm-archive .h-nav>button{white-space:normal;padding:4px 2px;min-height:44px;font-size:12px}.gm-archive .h-cloud-controls{grid-column:1/-1;justify-content:flex-end;margin-left:0}.gm-archive .h-player{grid-template-columns:minmax(0,1fr) auto;gap:4px 8px}.gm-archive .h-playing-title{grid-column:1;grid-row:1}.gm-archive .h-player-actions{grid-column:2;grid-row:1}.gm-archive .h-scrubber{grid-column:1/-1;grid-row:2}.gm-archive .h-menu-panel button{min-height:44px}}
`}</style><audio ref={audio} preload="metadata" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onTimeUpdate={e=>setPosition(e.currentTarget.currentTime)} onLoadedMetadata={e=>{if(Number.isFinite(e.currentTarget.duration))setTotal(e.currentTarget.duration);}} onError={playbackError}/>
    {signingOut?<div className={styles.login}>Signing out…</div>:initial?<div className={styles.login}>Opening archive…</div>:!data?<div className={styles.login}><img className="h-brand" src={ATLAS_ICON} width={64} height={64} alt=""/><h1>Harmonics</h1><p>Private sound archive</p><form onSubmit={login}><label>Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className={styles.primary} disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form>{error&&<p role="alert" className={styles.error}>{error}</p>}{!error&&notice&&<p role="status">{notice}</p>}{pending&&<p>Sign in again to recover your unsaved recording. Keep this tab open.</p>}</div>:<>
    <div className={styles.workspace}><header className={styles.top}><div><div className={styles.heading}>{selected&&<button aria-label="Back" title={selected.parent_id?"Back · drop a song to move it to the parent folder":"Back · drop a song to move it to Unfiled"} className={dropFolder==='parent'?styles.tileDrop:''} onDragOver={e=>{if(isTrackDrag(e))folderDragOver(e,'parent');}} onDragLeave={()=>setDropFolder(null)} onDrop={e=>{if(isTrackDrag(e))folderDrop(e,selected.parent_id);}} onClick={()=>navigate('projects',selected.parent_id)}><Glyph name="back"/></button>}<h1>{view==='trash'?'Trash':view==='all'?'Everything':view==='favorites'?'Favorites':view==='unfiled'?'Unfiled':selected?.name||'Projects'}</h1>{selected&&<FolderOptions name={selected.name} actions={folderActions(selected,false)}/>}</div><small>{view==='projects'&&!current&&!query?`${children.length} ${children.length===1?'project':'projects'}`:`${projectTotals?.count??summaryTracks.length} ${(projectTotals?.count??summaryTracks.length)===1?'recording':'recordings'} · ${size(projectTotals?.bytes??summaryTracks.reduce((s,t)=>s+Number(t.byte_count),0))}${view==='trash'?` · ${deletedFolders.length} folders`:view==='projects'&&!query?` · ${projectTotals?.folders??children.length} folders`:''}`}</small></div><div className={styles.actions}>{view==='trash'?<button disabled={busy||recording||(!data.recordings.some(t=>t.trashed_at&&!t.purge_done)&&!deletedFolders.length)} onClick={()=>{setError('');setEmptyConfirm(true);}}>Empty Trash</button>:<button onClick={()=>chooseAudio(view==='projects'?current:null)} disabled={busy||recording||!!pending}>+ Add audio</button>}{view==='projects'&&<button className={styles.primary} onClick={()=>{setNewFolder(true);setFolderName('');setFolderEdit(null);setFolderDelete(null);setEditing(null);setError('');}} disabled={busy}>+ {current?'New Folder':'New Project'}</button>}</div></header>
    <nav className={`${styles.nav} h-nav`} aria-label="Archive sections"><button className={view==='projects'?styles.selected:''} aria-current={view==='projects'?'page':undefined} onClick={()=>navigate('projects')}>Projects</button><button className={view==='favorites'?styles.selected:''} aria-current={view==='favorites'?'page':undefined} onClick={()=>navigate('favorites')}>Favorites</button><button className={view==='all'?styles.selected:''} aria-current={view==='all'?'page':undefined} onClick={()=>navigate('all')}>Everything</button><button className={`${view==='unfiled'?styles.selected:''} ${dropFolder==='unfiled'?styles.tileDrop:''}`} aria-current={view==='unfiled'?'page':undefined} title="Drop a song here to move it to Unfiled" onDragOver={e=>{if(isTrackDrag(e))folderDragOver(e,'unfiled');}} onDragLeave={()=>setDropFolder(null)} onDrop={e=>{if(isTrackDrag(e))folderDrop(e,null);}} onClick={()=>navigate('unfiled')}>Unfiled</button><button className={view==='trash'?styles.selected:''} aria-current={view==='trash'?'page':undefined} onClick={()=>navigate('trash')}>Trash</button><div className={`${styles.navEnd} h-cloud-controls`}><div className="h-storage" title="Cloud listing includes recordings in Trash until permanently removed. 10 GB is a reference allowance."><small style={{color:storageBytes>=CLOUD_QUOTA?'#ef7777':storageBytes>=CLOUD_QUOTA*.9?'#e5ad62':undefined}}>{(storageBytes/1e9).toFixed(2)} / 10 GB</small><progress aria-label="Cloud storage usage" aria-valuetext={`${(storageBytes/1e9).toFixed(2)} GB of 10 GB; ${quotaState(storageBytes)}`} max={CLOUD_QUOTA} value={Math.min(storageBytes,CLOUD_QUOTA)}/></div><details className="h-menu h-cloud"><summary>☁ {busy?'Working…':'Cloud'} <span aria-hidden="true">⌄</span></summary><div className="h-menu-panel"><button className={styles.refresh} onClick={e=>{e.currentTarget.closest('details')!.open=false;void refreshNow();}} disabled={busy||recording}><Glyph name="refresh"/> Sync now</button><button onClick={e=>{e.currentTarget.closest('details')!.open=false;void logout();}} disabled={busy||recording}>Sign out</button></div></details></div></nav>
    <div className={styles.searchWrap}><Glyph name="search"/><input className={styles.search} placeholder="Search recordings" aria-label="Search recordings" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    <input type="file" accept="audio/*,.wav,.mp3,.m4a,.aiff,.flac,.caf,.webm" hidden ref={fileInput} onChange={e=>{const f=e.target.files?.[0];const target=importDestination.current;importDestination.current=null;if(f)void importFile(f,target);e.target.value='';}}/>
    {error&&<div role="alert" className={styles.error}>{error}<button onClick={()=>setError('')} aria-label="Dismiss error">×</button></div>}
    {emptyConfirm&&<Modal title="Empty Trash?" onClose={()=>setEmptyConfirm(false)} busy={busy} error={error}><p>All recordings currently in Trash will be permanently removed from cloud storage; protected Mac copies are not deleted. Deleted folder entries will be removed from this browser’s Trash only. Cloud folder tombstones remain recoverable on other devices. Audio already exported to Ableton is unaffected.</p><div className={styles.dialogChoices}><button disabled={busy} onClick={()=>void emptyTrash()}>Empty Trash</button><button disabled={busy} onClick={()=>setEmptyConfirm(false)}>Cancel</button></div></Modal>}
    {newFolder&&<Modal title={current?'New folder':'New project'} onClose={()=>setNewFolder(false)} busy={busy} error={error}><form className={styles.form} onSubmit={createFolder}><input autoFocus placeholder="Folder name" aria-label="Folder name" required value={folderName} onChange={e=>setFolderName(e.target.value)}/><div className={styles.colors}>{palette.map(c=><button key={c} type="button" aria-label={`Folder color ${c}`} aria-pressed={color===c} style={{background:`#${c}`}} onClick={()=>setColor(c)}/>)}</div><button className={styles.primary} disabled={busy}>Create</button></form></Modal>}
    <div className={`${styles.library} ${dragging?styles.dragging:''}`} onDragOver={e=>{if(view!=='trash'&&e.dataTransfer.types.includes('Files')&&!isTrackDrag(e)){e.preventDefault();e.dataTransfer.dropEffect='copy';setDragging(true);}}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setDragging(false);}} onDrop={e=>{if(view==='trash')return;e.preventDefault();const internal=isTrackDrag(e);finishDrag();if(!internal&&e.dataTransfer.types.includes('Files'))handleDrop(e.dataTransfer.files,view==='projects'?current:null);}}>
    {view==='projects'&&!query&&<div className={styles.grid}>{children.map(f=>{const t=totals(f.id),hex=/^[0-9a-f]{6}$/i.test(f.color_hex||'')?f.color_hex:palette[0];return <div key={f.id} className={`${styles.tile} ${dropFolder===f.id?styles.tileDrop:''}`} style={{'--folder':`#${hex}`} as CSSProperties} onDragOver={e=>folderDragOver(e,f.id)} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDropFolder(null);}} onDrop={e=>folderDrop(e,f.id)}><button className={styles.folder} onClick={()=>navigate('projects',f.id)} onContextMenu={e=>{e.preventDefault();if(!busy&&!recording)beginFolderEdit(f);}}><FolderIcon/><strong>{f.name}</strong><small>{t.count} {t.count===1?'recording':'recordings'}{t.folders>0?` · ${t.folders} ${t.folders===1?'folder':'folders'}`:''}<br/>{size(t.bytes)}</small></button><div className={styles.tileActions}><FolderOptions name={f.name} actions={folderActions(f,true)}/></div></div>;})}{!children.length&&!current&&<p className={styles.muted}>No projects yet.</p>}</div>}
    {folderDelete&&<Modal title={`Trash ${folderDelete.name}?`} onClose={()=>setFolderDelete(null)} busy={busy} error={error}>{emptyLeaf(folderDelete)?<><p>This project is empty. Move it to Trash without changing any recordings. The server checks again before deleting the folder.</p><div className={styles.dialogChoices}><button disabled={busy} onClick={()=>void saveFolder(folderDelete,folderDelete.name,folderDelete.parent_id,folderDelete.color_hex||palette[0],true,false,false)}>Trash empty project</button><button disabled={busy} onClick={()=>setFolderDelete(null)}>Cancel</button></div></>:<><p>Its subfolders will also move to Trash. Choose what happens to the recordings. Originals are not permanently deleted.</p><div className={styles.dialogChoices}><button disabled={busy} onClick={()=>void saveFolder(folderDelete,folderDelete.name,folderDelete.parent_id,folderDelete.color_hex||palette[0],true,true,false)}>Keep recordings in Unfiled</button><button disabled={busy} onClick={()=>void saveFolder(folderDelete,folderDelete.name,folderDelete.parent_id,folderDelete.color_hex||palette[0],true,true,true)}>Trash recordings too</button><button disabled={busy} onClick={()=>setFolderDelete(null)}>Cancel</button></div></>}</Modal>}
    {folderEdit&&<Modal title="Edit folder" onClose={()=>setFolderEdit(null)} busy={busy} error={error}><form className={styles.form} onSubmit={e=>{e.preventDefault();void saveFolder(folderEdit,folderName,editParent,color,false);}}><label>Name<input required maxLength={512} value={folderName} onChange={e=>setFolderName(e.target.value)}/></label><label>Parent<select value={editParent||''} onChange={e=>setEditParent(e.target.value||null)}><option value="">Projects</option>{data.folders.filter(f=>!f.trashed_at&&!descendants(folderEdit.id).has(f.id)).map(f=><option key={f.id} value={f.id}>{folderPath(f.id)}</option>)}</select></label><div className={styles.colors}>{palette.map(c=><button key={c} type="button" aria-label={`Color ${c}`} style={{background:`#${c}`}} aria-pressed={color===c} onClick={()=>setColor(c)}/>)}</div><label>Custom color<input type="color" value={`#${color}`} onChange={e=>setColor(e.target.value.slice(1))}/></label><div className={styles.actions}><button className={styles.primary} disabled={busy}>Save</button><button type="button" onClick={()=>setFolderEdit(null)}>Cancel</button></div></form></Modal>}
    {view==='trash'&&deletedFolders.length>0&&<section className={styles.list}><h2>Deleted folders</h2>{deletedFolders.map(f=><div key={f.id} className={styles.track}><strong>{f.name}</strong><button disabled={busy||recording} onClick={()=>void saveFolder(f,f.name,data.folders.some(x=>x.id===f.parent_id&&!x.trashed_at)?f.parent_id:null,f.color_hex||palette[0],false)}>Restore Folder</button><button disabled={busy||recording||!ownerKey} aria-label={`Remove ${f.name} from this browser’s Trash`} title="Remove folder entry locally" onClick={()=>{if(confirm('Remove this folder entry from Trash in this browser? Cloud folder tombstones and all audio are retained.'))dismissFolders([f]);}}><Glyph name="trash"/></button></div>)}<small>Restored folders are empty; recordings remain in Unfiled or Trash. Removing a folder entry here does not delete cloud metadata or audio.</small></section>}
    {(visibleTracks.length>0||view!=='projects'||current||query)&&<section className={styles.list}><h2>Recordings</h2>{visibleTracks.length?visibleTracks.map(t=><div className={styles.track} key={t.id}><div className={styles.trackInfo} style={!t.trashed_at?{userSelect:'none',cursor:'grab'}:undefined} draggable={!t.trashed_at&&!busy&&!recording} title={t.trashed_at?undefined:'Drag title to Ableton · drag grip to move into a folder'} onMouseEnter={()=>{if(!t.trashed_at&&!busy&&!recording)void exportLink(t).catch(()=>{});}} onDragStart={e=>startExportDrag(e,t)} onDragEnd={finishDrag}><strong>{!t.trashed_at&&<span aria-label="Drag to move recording into folder" title="Drag to move into folder" draggable={!busy&&!recording} onDragStart={e=>{e.stopPropagation();startTrackDrag(e,t);}} onDragEnd={e=>{e.stopPropagation();finishDrag();}} style={{display:'inline-block',opacity:.65,marginRight:8,cursor:'grab',padding:'2px 4px'}}>⠿</span>}{nameOf(t)}</strong><small>{time(t.duration_seconds)} · {t.extension.toUpperCase()} · {size(Number(t.byte_count))}</small></div><div className={styles.actions}>{t.trashed_at?(t.purged_at?<small>Deletion pending · retry Empty Trash</small>:<button disabled={busy||recording} onClick={()=>void restoreTrack(t)}>Restore</button>):<><button disabled={busy||recording} aria-label={`Move ${nameOf(t)}`} title="Move recording to folder" onClick={()=>{setMoving(t);setMoveDestination(t.folder_id);setError('');}} style={{width:'auto',minWidth:52,minHeight:44,padding:'0 9px'}}>Move</button><button aria-label="Download original" title="Click to download · drag to Ableton" draggable={!busy&&!recording} onMouseEnter={()=>void exportLink(t).catch(()=>{})} onFocus={()=>void exportLink(t).catch(()=>{})} onDragStart={e=>startExportDrag(e,t)} onDragEnd={finishDrag} onClick={()=>void downloadTrack(t)}>↓</button><button aria-label={active?.id===t.id&&playing?'Pause':'Play'} onClick={()=>void play(t)}><Glyph name={active?.id===t.id&&playing?'pause':'play'}/></button><button disabled={busy||recording} aria-label={t.favorite?'Unfavorite':'Favorite'} onClick={()=>void editTrack(t,t.name,t.folder_id,false,!t.favorite,t.notes)}><Glyph name="star" filled={t.favorite}/></button><button disabled={busy||recording} onClick={()=>{setEditing(t);const n=splitName(t.name);setEditName(n.title);setEditVersion(n.version);setEditStatus(n.status);setEditFolder(t.folder_id);setEditNotes(t.notes||'');setError('');}} aria-label="Edit recording" title="Edit recording"><Glyph name="edit"/></button><button disabled={busy||recording} onClick={()=>{if(confirm('Move this recording to cloud Trash? The Mac keeps its local copy in protected mode.'))void editTrack(t,t.name,t.folder_id,true);}} aria-label="Trash recording" title="Move recording to Trash" className={styles.dangerIcon}><Glyph name="trash"/></button></>}</div></div>):<p className={styles.muted}>No recordings here yet.</p>}</section>}
    </div></div>
    {moving&&<Modal title="Move recording" onClose={()=>{setMoving(null);setError('');}} busy={busy} error={error}>
      <form className={styles.form} onSubmit={async e=>{e.preventDefault();if(await moveDroppedTrack(moving,moveDestination))setMoving(null);}}>
        <strong style={{overflowWrap:'anywhere'}}>{nameOf(moving)}</strong>
        <small>Current folder: {moving.folder_id?folderPath(moving.folder_id):'Unfiled'}</small>
        <div role="group" aria-label="Choose destination" style={{display:'grid',gap:6,maxHeight:'min(38dvh, 320px)',overflowY:'auto',overscrollBehavior:'contain',padding:3}}>
          {[{id:null,path:'Unfiled'},...destinations].map(f=><button key={f.id||'unfiled'} type="button" aria-pressed={moveDestination===f.id} disabled={busy} onClick={()=>{setMoveDestination(f.id);setError('');}} style={{width:'100%',minHeight:48,display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,textAlign:'left',whiteSpace:'normal',overflowWrap:'anywhere',padding:'9px 12px',border:moveDestination===f.id?'2px solid var(--blue)':undefined}}>
            <span style={{minWidth:0}}>{f.path}{moving.folder_id===f.id&&<small style={{display:'block'}}>Current location</small>}</span><span aria-hidden="true" style={{flexShrink:0}}>{moveDestination===f.id?'✓':''}</span>
          </button>)}
        </div>
        <small>Destination: {moveDestination===null?'Unfiled':destinations.find(f=>f.id===moveDestination)?.path||'Unavailable'}. Original audio stays unchanged.</small>
        <div className={styles.actions}><button type="submit" className={styles.primary} style={{minHeight:44}} disabled={busy||recording||moving.folder_id===moveDestination||(moveDestination!==null&&!destinations.some(f=>f.id===moveDestination))}>{busy?'Moving…':'Move recording'}</button><button type="button" style={{minHeight:44}} disabled={busy} onClick={()=>{setMoving(null);setError('');}}>Cancel</button></div>
      </form>
    </Modal>}
    {editing&&<Modal title="Edit recording" onClose={()=>setEditing(null)} busy={busy} error={error}><form className={styles.form} onSubmit={e=>{e.preventDefault();if(!editName.trim()||!validVersion(editVersion)||compose(editName,editVersion,editStatus).length>512){setError('Enter a song title and an optional version such as V2.');return;}void editTrack(editing,compose(editName,editVersion,editStatus),editFolder,false,editing.favorite,editNotes);}}><label>Song title<input required maxLength={512} value={editName} onChange={e=>setEditName(e.target.value)} disabled={busy}/></label><label>Version (optional)<input placeholder="V2" value={editVersion} onChange={e=>setEditVersion(e.target.value)} disabled={busy}/></label><label>Status (optional)<select value={editStatus} onChange={e=>setEditStatus(e.target.value)}><option value="">None</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><small className={styles.namePreview}>{date(editing.recorded_at)}_{compose(editName,editVersion,editStatus)}</small><label>Folder<select value={editFolder||''} onChange={e=>setEditFolder(e.target.value||null)} disabled={busy}><option value="">Unfiled</option>{data.folders.filter(f=>!f.trashed_at).map(f=><option key={f.id} value={f.id}>{folderPath(f.id)}</option>)}</select></label><label>Notes<textarea maxLength={4000} value={editNotes} onChange={e=>setEditNotes(e.target.value)}/></label><div className={styles.actions}><button className={styles.primary} disabled={busy}>Save</button><button type="button" disabled={busy} onClick={()=>setEditing(null)}>Cancel</button></div></form></Modal>}
    <div className={styles.dock}>
    {active&&<section className={`${styles.player} h-player`}><span className="h-playing-title">{nameOf(active)}</span><div className="h-scrubber"><small>{time(position)}</small><input type="range" aria-label="Playback position" min={0} max={Math.max(total,0.01)} step="0.1" value={Math.min(position,Math.max(total,0.01))} onChange={e=>{if(audio.current&&Number.isFinite(audio.current.duration))audio.current.currentTime=Number(e.target.value);}}/><small>{time(total)}</small></div><div className="h-player-actions"><button onClick={()=>void play(active)} aria-label={playing?'Pause':'Play'}><Glyph name={playing?'pause':'play'}/></button><button onClick={stopPlayback} aria-label="Close player"><Glyph name="close"/></button></div></section>}
    {pendingBox}
    <section className={styles.recorder}><small>{recording?'Recording':`New recording · ${view==='projects'&&selected?selected.name:'Unfiled'}`}</small><div className={styles.timer}>{time(recording?elapsed:0)}</div><div className={styles.recordControls}><button className={styles.record} aria-label={recording?'Stop recording':'Start recording'} disabled={busy||!!pending||view==='trash'} onClick={()=>recording?rec.current?.stop():void startRecording()}><span className={recording?styles.stop:''}/></button><div className={styles.settings}><button className={styles.iconButton} aria-label="Recording settings" aria-expanded={settingsOpen} onClick={()=>setSettingsOpen(!settingsOpen)}><Glyph name="settings"/></button>{settingsOpen&&<div className={styles.settingsPanel}><label>Input<select value={channels} onChange={e=>{setChannels(e.target.value);setSettingsOpen(false);}} disabled={recording||busy}><option value="1">Mono requested</option><option value="2">Stereo requested</option></select></label><small>Format depends on browser.</small></div>}</div></div><small>{recording?capture:`${channels==='1'?'Mono':'Stereo'} · Browser-native audio`}</small>{status&&<small role="status">{status}</small>}<small title="Web version">Harmonics Web v0.29.1</small></section></div>
    </>}
  </main>;
}
