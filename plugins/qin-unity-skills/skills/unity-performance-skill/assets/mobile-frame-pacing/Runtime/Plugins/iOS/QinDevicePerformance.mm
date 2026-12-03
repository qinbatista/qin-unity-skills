#import <Foundation/Foundation.h>

extern "C" int QinFramePacingThermalLevel()
{
    if (@available(iOS 11.0, *))
        return (int)NSProcessInfo.processInfo.thermalState;
    return -1;
}

extern "C" int QinFramePacingPowerSaveMode()
{
    if (@available(iOS 9.0, *))
        return NSProcessInfo.processInfo.lowPowerModeEnabled ? 1 : 0;
    return -1;
}
