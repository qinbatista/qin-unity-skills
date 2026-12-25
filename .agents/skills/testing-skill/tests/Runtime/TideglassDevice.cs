using UnityEngine;
using UnityEngine.Rendering.Universal;

// Trigger volumes define the area that can respond to the pilot's passing headlamp.
public sealed class TideglassDevice : MonoBehaviour
{
    public Light2D status;
    public float center;
    public CircleCollider2D sensor;
    public bool InRange(Vector3 pilot) => sensor.OverlapPoint(pilot);
    public void Float(float seconds)
    {
        var p=transform.position;
        p.y=center+Mathf.Sin(seconds*2.4f+p.x)*.14f;
        transform.position=p;
        transform.rotation=Quaternion.Euler(0,0,8*Mathf.Sin(seconds+p.x));
    }
}
