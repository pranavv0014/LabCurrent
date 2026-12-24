#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <windows.h>
#include <evntrace.h>
#include <evntcons.h>
#include <map>
#include <mutex>
#include <thread>
#include <string>
#include <cstring>
#pragma comment(lib,"advapi32.lib")
#pragma comment(lib,"ws2_32.lib")

// Microsoft-Windows-Kernel-Network, as described by the installed Windows manifest.
const GUID provider={0x7dd42a49,0x5329,0x4832,{0x8d,0xfd,0x43,0xd9,0x79,0x15,0x3a,0x88}};
struct Counters { unsigned long long rx=0,tx=0,udp=0,tcp=0; };
std::map<DWORD,Counters> totals;
std::mutex guard;
bool loop(const unsigned char* a,int len){
 if(len==4)return a[0]==127;
 const unsigned char v6[16]={0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1};
 const unsigned char mapped[13]={0,0,0,0,0,0,0,0,0,0,255,255,127};
 return !memcmp(a,v6,16)||!memcmp(a,mapped,13);
}
void WINAPI collect(EVENT_RECORD* rec){
 if(!IsEqualGUID(rec->EventHeader.ProviderId,provider))return;
 int id=rec->EventHeader.EventDescriptor.Id;
 if(id!=10&&id!=11&&id!=26&&id!=27&&id!=42&&id!=43&&id!=58&&id!=59)return;
 int len=(id&16)?16:4;
 if(rec->UserDataLength<8+2*len)return;
 auto p=static_cast<unsigned char*>(rec->UserData);
 if(loop(p+8,len)||loop(p+8+len,len))return;
 DWORD pid,size;
 memcpy(&pid,p,4);memcpy(&size,p+4,4);
 std::lock_guard<std::mutex> lock(guard);
 auto &c=totals[pid];
 (id%2?c.rx:c.tx)+=size;
 (id>=42?c.udp:c.tcp)+=size;
}
int wmain(int argc,wchar_t** argv){
 if(argc!=3)return 2;
 HANDLE owner=OpenProcess(SYNCHRONIZE,FALSE,wcstoul(argv[1],nullptr,10));
 if(!owner)return 3;
 WSADATA ws;
 if(WSAStartup(MAKEWORD(2,2),&ws))return 4;
 SOCKET out=socket(AF_INET,SOCK_DGRAM,IPPROTO_UDP);
 sockaddr_in addr{};addr.sin_family=AF_INET;addr.sin_port=htons((u_short)wcstoul(argv[2],nullptr,10));addr.sin_addr.s_addr=htonl(INADDR_LOOPBACK);
 wchar_t name[]=L"LabCurrent.LocalRates";
 alignas(EVENT_TRACE_PROPERTIES) char storage[sizeof(EVENT_TRACE_PROPERTIES)+512]{};
 auto props=reinterpret_cast<EVENT_TRACE_PROPERTIES*>(storage);
 props->Wnode.BufferSize=sizeof(storage);
 props->Wnode.Flags=WNODE_FLAG_TRACED_GUID;
 props->Wnode.ClientContext=1;
 props->LogFileMode=EVENT_TRACE_REAL_TIME_MODE;
 props->LoggerNameOffset=sizeof(EVENT_TRACE_PROPERTIES);
 props->FlushTimer=1;
 TRACEHANDLE session=0;
 DWORD err=StartTraceW(&session,name,props);
 if(err)return err;
 auto stop=[&](){ControlTraceW(session,name,props,EVENT_TRACE_CONTROL_STOP);};
 EVENT_TRACE_LOGFILEW lf{};
 lf.LoggerName=name;
 lf.ProcessTraceMode=PROCESS_TRACE_MODE_REAL_TIME|PROCESS_TRACE_MODE_EVENT_RECORD;
 lf.EventRecordCallback=collect;
 TRACEHANDLE reader=OpenTraceW(&lf);
 if(reader==INVALID_PROCESSTRACE_HANDLE){stop();return 5;}
 err=EnableTraceEx2(session,&provider,EVENT_CONTROL_CODE_ENABLE_PROVIDER,TRACE_LEVEL_VERBOSE,0,0,0,nullptr);
 if(err){stop();CloseTrace(reader);return err;}
 std::thread consumer([&](){ProcessTrace(&reader,1,nullptr,nullptr);});
 ULONGLONG last=GetTickCount64();
 while(WaitForSingleObject(owner,2000)==WAIT_TIMEOUT){
  std::map<DWORD,Counters> sample;
  {std::lock_guard<std::mutex> lock(guard);sample.swap(totals);}
  auto now=GetTickCount64();
  std::string msg=std::to_string(now-last);last=now;
  for(auto &kv:sample){
   auto &c=kv.second;
   msg+=" "+std::to_string(kv.first)+","+std::to_string(c.rx)+","+std::to_string(c.tx)+","+std::to_string(c.tcp)+","+std::to_string(c.udp);
   if(msg.size()>60000)break;
  }
  sendto(out,msg.data(),(int)msg.size(),0,(sockaddr*)&addr,sizeof(addr));
 }
 stop();CloseTrace(reader);consumer.join();closesocket(out);WSACleanup();CloseHandle(owner);
 return 0;
}

