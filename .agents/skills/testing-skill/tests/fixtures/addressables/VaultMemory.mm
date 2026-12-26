#import <mach/mach.h>
#import <Metal/Metal.h>

extern "C" long long VaultFootprint()
{
    task_vm_info_data_t data = {};
    mach_msg_type_number_t count = TASK_VM_INFO_COUNT;
    kern_return_t result = task_info(mach_task_self(), TASK_VM_INFO, (task_info_t)&data, &count);
    return result == KERN_SUCCESS ? (long long)data.phys_footprint : -1;
}

extern "C" long long VaultTextureBytes(void *pointer)
{
    id<MTLTexture> texture = (__bridge id<MTLTexture>)pointer;
    while (texture.parentTexture) texture = texture.parentTexture;
    return texture ? (long long)texture.allocatedSize : -1;
}
