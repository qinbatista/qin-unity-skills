using System;
using System.IO;
using UnityEditor;
using UnityEngine;
using static UnityEngine.Mathf;

// Original vector shapes rasterized once in the Editor. Coordinates start at the top left.
internal sealed class TideArt
{
    readonly int w,h;
    readonly Color32[] pixels;
    readonly System.Random seed = new System.Random(7351);
    const int Ink=0x0d2034, Brass=0xe58832, Sand=0xffdc7e, Cyan=0x67fff1;
    float Rand(float a,float b)=>Lerp(a,b,(float)seed.NextDouble());
    TideArt(int width,int height){ w=width; h=height; pixels=new Color32[w*h]; }
    static Color32 RGB(int color)=>new Color32((byte)(color>>16),(byte)(color>>8),(byte)color,255);
    void Dot(int x,int y,Color32 c,float alpha=1){
        if((uint)x>=w||(uint)y>=h||alpha<=0)return;
        int idx=(h-1-y)*w+x;
        var old=pixels[idx];
        if(alpha>=1){pixels[idx]=c;return;}
        float coverage=alpha+(old.a/255f)*(1-alpha);
        pixels[idx]=Color32.Lerp(old,c,alpha/coverage);
        pixels[idx].a=(byte)(255*coverage);
    }
    void Oval(float x,float y,float a,float b,int color,int shade=-1,float alpha=1){
        var hi=RGB(color);var lo=RGB(shade<0?color:shade);
        for(int j=Max(0,FloorToInt(y-b));j<=Min(h-1,CeilToInt(y+b));j++){
            float t=(j-y)/b;
            float dx=a*Sqrt(Max(0,1-t*t));
            var c=Color32.Lerp(hi,lo,.5f+t*.5f);
            for(int i=Max(0,FloorToInt(x-dx));i<=Min(w-1,CeilToInt(x+dx));i++)
                Dot(i,j,c,alpha*Clamp01(dx+.45f-Abs(i-x)));
        }
    }
    void Line(float x,float y,float a,float b,float r,int color){
        int count=CeilToInt(Vector2.Distance(new Vector2(x,y),new Vector2(a,b))/Max(1,r*.6f))+1;
        for(int i=0;i<=count;i++){
            float t=(float)i/count;
            Oval(Lerp(x,a,t),Lerp(y,b,t),r,r,color);
        }
    }
    void Box(int x,int y,int width,int height,int top,int bottom=-1){
        for(int j=Max(y,0);j<Min(h,y+height);j++){
            var c=Color32.Lerp(RGB(top),RGB(bottom<0?top:bottom),(float)(j-y)/height);
            for(int i=Max(x,0);i<Min(w,x+width);i++)Dot(i,j,c);
        }
    }
    void Ring(int x,int y,int radius,int color,int shade,int thickness,int core){
        Oval(x,y,radius,radius,color,shade);
        Oval(x,y,radius-thickness,radius-thickness,core);
    }
    void Bolts(int x,int y,int radius,int count,float size){
        for(int k=0;k<count;k++){
            float t=k*2*PI/count,px=x+Cos(t)*radius,py=y+Sin(t)*radius;
            Oval(px,py,size+1,size+1,Ink);
            Oval(px,py-1,size,size,Sand,0x9b4817);
        }
    }
    Sprite Save(string name,float ppu){
        string path="Assets/Tideglass/Art/"+name+".png";
        var tex=new Texture2D(w,h,TextureFormat.RGBA32,false);
        tex.SetPixels32(pixels);
        File.WriteAllBytes(path,tex.EncodeToPNG());
        UnityEngine.Object.DestroyImmediate(tex);
        AssetDatabase.ImportAsset(path,ImportAssetOptions.ForceSynchronousImport);
        var imp=(TextureImporter)AssetImporter.GetAtPath(path);
        imp.textureType=TextureImporterType.Sprite;
        imp.spriteImportMode=SpriteImportMode.Single;
        imp.spritePixelsPerUnit=ppu;
        imp.textureCompression=TextureImporterCompression.Uncompressed;
        imp.maxTextureSize=4096; imp.mipmapEnabled=false;
        imp.alphaIsTransparency=true; imp.npotScale=TextureImporterNPOTScale.None;
        imp.SaveAndReimport();
        return AssetDatabase.LoadAssetAtPath<Sprite>(path);
    }
    public static Sprite Draw(string name){
        switch(name){
            case "Ocean":return new TideArt(2952,810).Ocean();
            case "Skiff":return new TideArt(392,248).Skiff();
            case "Cell":return new TideArt(176,200).Cell();
            case "Lock":return new TideArt(408,496).Lock();
            case "Arch":return new TideArt(468,624).Arch();
            case "Reef":return new TideArt(448,242).Reef();
            case "Blocks":return new TideArt(128,128).Block();
            case "Bubble":return new TideArt(40,40).Bubble();
            default:throw new ArgumentException(name);
        }
    }
    Sprite Skiff(){
        // Thruster, rudder, brass hull, top hatch and glass dome.
        Line(57,133,23,69,11,Ink); Line(57,133,23,69,6,0xff7040);
        Line(57,133,25,188,11,Ink); Line(57,133,25,188,6,0xff7040);
        Box(28,99,101,68,Ink); Box(33,105,88,56,0x9db9af,0x233953);
        for(int k=0;k<3;k++)Line(37+k*14,106,37+k*14,159,4,Ink);
        Box(136,32,85,52,Ink); Box(143,37,70,43,0xf5ad45,0xa14628);
        Line(138,32,219,32,10,Ink);Line(138,30,219,30,5,Sand);
        Line(174,32,174,11,6,Ink);Line(174,11,201,11,6,Ink);Oval(202,12,6,7,0xff6240);
        Oval(193,136,132,89,Ink);
        Oval(193,135,125,83,0xffda58,0xbb3c1c);
        Oval(196,117,119,62,0xffec91,0xff8b0e);
        Oval(161,74,53,9,0xffffbc);
        Line(113,193,103,224,6,Ink);Line(259,192,272,224,6,Ink);
        Line(89,227,286,227,8,Ink);Line(89,224,283,224,3,0xa0ced0);
        for(int k=0;k<3;k++){
            Line(97+k*15,115,97+k*15,144,5,Ink);
            Line(96+k*15,113,96+k*15,138,1.5f,0x527589);
        }
        Ring(163,136,26,Ink,Ink,5,0x9a4927);
        Ring(163,136,21,Sand,Brass,5,Ink);
        Oval(163,136,11,11,0x0f5368,Cyan);Oval(159,130,4,3,0xffffff);
        Ring(257,131,86,Ink,0x141724,6,Ink);
        Ring(257,131,79,0xffed9e,0xb0612e,14,Ink);
        Bolts(257,131,72,12,3);
        Oval(257,131,58,58,0x071d3e,0x25c8e6);
        Oval(250,119,46,40,0x0d3658,0x116882);
        Oval(246,94,26,9,0x8bf8fc);Oval(220,110,7,6,0xfffcce);
        Oval(279,159,12,7,Cyan,-1,.65f);Oval(293,143,4,5,Cyan);
        Box(324,111,47,48,Ink);Box(326,116,40,37,0x9bbbc3,0x37465d);
        Oval(365,135,19,29,Ink);Oval(367,134,12,23,0xffffff,0xffd064);
        for(int i=0;i<7;i++)Oval(101+i*13,164+Sin(i*.45f)*6,2,2,Ink);
        return Save("Skiff",144);
    }
    Sprite Cell(){
        Oval(88,103,74,75,Ink);Ring(88,98,71,Sand,0xb54624,9,Ink);
        Ring(88,98,57,0x347998,0x073455,8,0x082e4c);Bolts(88,98,64,8,3);
        for(int k=0;k<4;k++){
            float t=k*PI/2;float x=Cos(t),y=Sin(t);
            Line(88+63*x,98+63*y,88+76*x,98+76*y,10,Ink);
            Oval(88+74*x,98+74*y,6,6,Sand);
        }
        for(int k=-43;k<=43;k++){
            float span=31*(1-Abs(k)/44f);
            for(int i=-(int)span;i<=span;i++)
                Dot(88+i,98+k,RGB(k<0?(i<0?0xfffcbe:0xffce30):(i<0?0xffac24:0xe66818)));
        }
        Line(73,81,86,61,2,0xffffff);
        return Save("Cell",158);
    }
    Sprite Lock(){
        Box(53,228,302,244,Ink);Box(64,219,280,243,0x496175,0x192844);
        for(int k=0;k<6;k++){
            int y=419+8*k;Box(43-5*k,y,322+10*k,9,k%2==0?0x70929c:Ink);
        }
        Oval(204,212,191,193,Ink);
        Ring(204,210,181,0x91b7b4,0x263e52,22,Ink);
        Ring(204,210,152,0xf4ca72,0x9c5033,21,Ink);
        Bolts(204,210,141,18,6);
        Ring(204,210,120,0x0a2031,0x4e7887,13,0x1a4053);
        for(int j=-6;j<=6;j++){
            int a=(int)Sqrt(104*104-j*j*225);
            Box(204-a,210+j*15,2*a,13,0x346079,0x183746);
        }
        Ring(204,210,59,Ink,Ink,9,0x335970);
        for(int k=0;k<6;k++){
            float t=PI*k/3;
            Line(204,210,204+Cos(t)*72,210+Sin(t)*72,6,0xe6954a);
        }
        Ring(204,210,29,Sand,Brass,7,Ink);
        Oval(204,210,15,15,Cyan,0x0390ca);
        return Save("Lock",102);
    }
    void Frond(float x,float y,float angle,float length,int depth,int stem,int tip){
        float a=x+Sin(angle)*length,b=y-Cos(angle)*length;
        float radius=depth*depth*.4f+.8f;
        Line(x,y,a,b,radius,stem);
        if(depth<1){Oval(a,b,2.6f,3.7f,tip);return;}
        if(depth>=2)Line(x-1,y-1,a-1,b-1,radius*.32f,tip);
        Frond(a,b,angle+Rand(-.5f,.55f),length*.72f,depth-1,stem,tip);
        Frond(a,b,angle+Rand(.42f,.91f),length*.66f,depth-1,stem,tip);
        Frond(a,b,angle-Rand(.31f,.95f),length*.7f,depth-1,stem,tip);
    }
    Sprite Ocean(){
        // Refracted sun shafts terminating behind three silhouettes of the flooded ruins.
        for(int i=0;i<w;i++){
            float glow=.5f+.5f*Sin(i*.009f);
            for(int j=0;j<h;j++){
                float t=(float)j/h, p=i+j*.41f+5*Sin(j*.009f);
                float rays=Pow(Max(0,Sin(p*.038f+Sin(p*.015f))),4)*.10f+
                           Pow(Max(0,Sin(p*.010f)),9)*.20f+Pow(Max(0,Sin(p*.115f)),8)*.028f;
                float v=Clamp01(t+.02f*Sin(i*.004f)-glow*.075f);
                Color32 c=Color32.Lerp(RGB(0x28b3b8),RGB(0x041127),Sqrt(v));
                Dot(i,j,Color32.Lerp(c,RGB(0x9fffee),rays*(1-t)+.025f*Rand(0,1)));
            }
        }
        for(int i=0;i<3;i++){
            int ground=445+i*91;int dark=new[]{0x155675,0x0d3c5a,0x092a48}[i];
            for(int k=-20;k<w+300;k+=(int)Rand(45,146)){
                int ht=(int)Rand(36,242),rad=(int)Rand(16,70);
                if(k%4==0){
                    Box(k,ground-ht,rad,ht+77,dark);
                    Box(k-6,ground-ht-4,rad+12,12,dark);
                    Box(k-3,ground-ht+21,rad+6,5,dark);
                }
                Oval(k,ground+24,rad*2,ht*.48f,dark);
                if(k%3==0)Frond(k,ground-.28f*ht,0,28,3,dark,dark);
            }
            Box(0,ground+44,w,h,dark);
        }
        for(int i=0;i<17;i++){
            int x=(int)Rand(0,w),y=(int)Rand(120,445);
            for(int j=0;j<7;j++){
                float px=x+Rand(-93,97),py=y+Rand(-32,33),r=Rand(3,10);
                Oval(px,py,r,.36f*r,0x0e4c62);
                Line(px-r*.55f,py,px-r*1.21f,py-r*.36f,1,0x104962);
                Line(px-r*.55f,py,px-r*1.21f,py+r*.36f,1,0x104962);
            }
        }
        for(int i=0;i<1920;i++){
            float r=Rand(.45f,2f);Oval(Rand(0,w),Rand(0,h),r,r,0xb1ffff,-1,Rand(.08f,.45f));
        }
        return Save("Ocean",82);
    }
    Sprite Reef(){
        for(int k=0;k<6;k++)Frond(Rand(80,350),Rand(155,194),Rand(-.7f,.8f),Rand(26,51),4,
            k%2==0?0xcc4662:0x227d74,k%2==0?0xffb293:0x8ce4b3);
        for(int k=0;k<41;k++){
            float x=Rand(24,424),y=Rand(168,224),r=Rand(7,30);
            Oval(x,y,r,r*.73f,0x387380,Ink);
            Oval(x-2,y-2,r*.8f,r*.42f,0x295568);
        }
        for(int k=0;k<10;k++){
            float x=Rand(55,395),y=Rand(103,173),r=Rand(6,14);
            Line(x,y,x+4,196,r,0xad466d);
            Oval(x,y,r*1.2f,r*.7f,0xffb184);Oval(x,y,r*.81f,r*.45f,0x64285b);
        }
        return Save("Reef",96);
    }
    Sprite Arch(){
        int stone=0x436176;
        for(int i=0;i<2;i++){
            int x=i*317+73;
            for(int k=0;k<7;k++){
                int y=228+54*k;
                Box(x-45,y,90,52,0x5d8391,0x2b4762);
                for(int j=-32;j<42;j+=16)Box(x+j,y+3,3,44,0x324758,stone);
                Box(x-45,y+2,90,3,0x99a9a2);
            }
            Box(x-59,203,118,38,Sand,0x744338);
            Box(x-52,222,104,6,Ink);
            Box(x-59,545,118,49,0x568494,Ink);
            for(int j=-2;j<=2;j++)Oval(x+j*21,213,4,4,0xb2814e);
        }
        for(int y=8;y<=205;y++)for(int x=12;x<456;x++){
            float dx=x-231,dy=y-207;
            float r=Sqrt(dx*dx+dy*dy),phi=(Atan2(dy,dx)+PI)*15/PI;
            if(r<112||r>198||phi-Floor(phi)<.025f)continue;
            float t=(r-112)/86f;
            Color32 c=Color32.Lerp(RGB(0x213a54),RGB(0x819993),t+.1f*Sin(Floor(phi)*45));
            if(r>184&&r<193)c=RGB(0xba8c53);
            if(r<120)c=RGB(0x659da2);
            Dot(x,y,c);
        }
        Ring(231,55,42,Sand,Brass,9,Ink);
        Ring(231,55,26,0x5edadb,0x196585,6,0x1a4759);
        Oval(231,55,12,12,0x60efe1);
        for(int j=0;j<62;j++){
            float a=Rand(PI,2*PI),r=Rand(185,197);
            Oval(231+Cos(a)*r,207+Sin(a)*r,Rand(5,11),Rand(5,16),0x57b794,0x14555e);
        }
        return Save("Arch",90);
    }
    Sprite Block(){
        Box(0,0,128,128,0x112539);
        for(int j=0;j<3;j++){
            for(int k=0;k<3;k++){
                int x=k*52-(j%2)*24,y=j*43;
                Box(x,y,49,40,0x547682,0x152a48);
                Box(x+1,y+2,46,3,0x709793);
                for(int z=0;z<8;z++)Oval(x+Rand(0,47),y+Rand(5,34),Rand(1,4),1,0x174155);
            }
        }
        return Save("Blocks",96);
    }
    Sprite Bubble(){
        Oval(20,20,16,16,0x9bfaff,-1,.12f);
        Oval(14,10,5,3,0xc9ffff,-1,.85f);
        Oval(25,30,4,2,Cyan,-1,.4f);
        return Save("Bubble",150);
    }
}
