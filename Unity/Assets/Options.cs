using UnityEngine;

[System.Serializable]
sealed class Options
{
    public float gravity = 19, drag = .00135f, steering = 1, assist = 1, elasticity = 1, damping = 1, retraction = 17, acceleration = 13;
    public float sensitivity = 1, fov = 70, roll = .66f, zoom = .75f, music = .76f, master = .78f, wind = .72f, web = .82f, opening = .8f;
    public bool invert, reduced, numbers, autoAim = true, reticle = true;
    public int sky = 4, quality = 2;
    public KeyCode[] keys ={KeyCode.W,KeyCode.S,KeyCode.A,KeyCode.D,KeyCode.Mouse0,KeyCode.Mouse1,
        KeyCode.Space,KeyCode.LeftShift,KeyCode.E,KeyCode.R,KeyCode.LeftArrow,KeyCode.RightArrow};
}
